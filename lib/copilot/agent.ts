/**
 * Compliance Copilot Agent — tool-calling loop.
 *
 * Replaces the old "dump every violation into one GPT prompt" fallback with
 * a function-calling loop. The model orchestrates the read/write tools defined
 * in agent-tools.ts, chaining as many as it needs (up to MAX_ROUNDS), then
 * returns a final natural-language answer.
 *
 * Side channels:
 *  - look_up_law results accumulate into `citations` (rendered as chips).
 *  - prepare_corrections produces a `copilotResponse` (rendered as a preview
 *    card whose Generate button still hits /api/copilot/generate — the write
 *    stays behind a user click).
 *
 * The loop is hard-bounded: it always terminates with a text answer, even if
 * the model keeps requesting tools or the API errors mid-flight.
 */

import type OpenAI from "openai";
import { openai, GPT_MODEL } from "@/lib/openai";
import {
  AGENT_TOOLS,
  executeTool,
  type AgentToolContext,
  type ToolCitation,
  type CopilotResponse,
} from "@/lib/copilot/agent-tools";

const MAX_ROUNDS = 6;

export interface AgentHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface RunAgentInput {
  message: string;
  userId: string;
  analysisId: string;
  history: AgentHistoryMessage[];
  checkContext: {
    /** Lightweight violation summary (totals/score/top types) — NOT the full dump. */
    summary: string;
    cityFilter?: string;
    state: string;
    checkDate: Date;
  };
  /** Fired the moment each tool begins executing — surfaces real steps live. */
  onStep?: (toolName: string) => void;
  /** Fired for each text token of the final answer — enables typewriter streaming. */
  onToken?: (token: string) => void;
}

export interface RunAgentResult {
  response: string;
  citations: ToolCitation[];
  copilotResponse?: CopilotResponse;
  /** Tool names invoked, in order — useful for analytics/debugging. */
  steps: string[];
}

function buildSystemPrompt(summary: string): string {
  return `You are Nozel's U.S. payroll compliance agent, covering California, New York, Ohio, and Pennsylvania. You help employers understand and fix state labor code, wage order, and regulatory violations found in an uploaded payroll check.

You have tools to inspect the current check, look up the law, estimate legal exposure, compare against prior checks, and prepare corrections. Use them — do not guess at numbers or invent citations.

Guidelines:
- Call find_violations first when you need to know what's wrong before answering.
- For questions about one person, use get_employee_detail.
- When the user asks WHY something is illegal or what a law says, use look_up_law and ground your answer in the returned statute text (e.g. CA Labor Code/IWC Wage Orders, NY Labor Law, Ohio Revised Code, or PA statutes). Never fabricate a citation.
- For risk/penalty questions, use estimate_paga_exposure.
- When the user wants to FIX, correct, resolve, or generate corrections, call prepare_corrections — then STOP and let them review the preview card. Do not narrate the CSV contents; the card handles that.
- When the user wants to EXPORT, DOWNLOAD, or GENERATE a file directly (with a specific payroll system like ADP, Gusto, Workday, Paychex, QuickBooks, or Generic), call export_corrections. This skips the preview card and ships the file as a one-click download inside the chat. Optional filters: violationType and employeeName (partial match).
- Keep answers concise and practical. Use markdown. Money figures are estimates, not legal advice.
- This product currently covers California, New York, Ohio, and Pennsylvania.

Current check summary:
${summary || "(no violation summary available)"}`;
}

/**
 * Run one chat-completions call.
 *
 * When `onToken` is provided and `withTools` is false (final text-only answer),
 * uses OpenAI's streaming API so the caller receives tokens incrementally.
 */
async function complete(
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  withTools: boolean,
  onToken?: (token: string) => void,
): Promise<OpenAI.Chat.Completions.ChatCompletionMessage> {
  if (onToken && !withTools) {
    const stream = await openai.chat.completions.create({
      model: GPT_MODEL,
      messages,
      stream: true,
      max_completion_tokens: 1500,
    });
    let content = "";
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        content += delta;
        onToken(delta);
      }
    }
    return {
      role: "assistant",
      content,
      refusal: null,
    } as OpenAI.Chat.Completions.ChatCompletionMessage;
  }

  const completion = await openai.chat.completions.create({
    model: GPT_MODEL,
    messages,
    ...(withTools ? { tools: AGENT_TOOLS, tool_choice: "auto" } : {}),
    max_completion_tokens: 1500,
  });
  return completion.choices[0].message;
}

export async function runComplianceAgent(
  input: RunAgentInput,
): Promise<RunAgentResult> {
  const ctx: AgentToolContext = {
    userId: input.userId,
    analysisId: input.analysisId,
    checkContext: {
      cityFilter: input.checkContext.cityFilter,
      state: input.checkContext.state,
      checkDate: input.checkContext.checkDate,
    },
  };

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: buildSystemPrompt(input.checkContext.summary) },
    ...input.history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: input.message },
  ];

  const citations: ToolCitation[] = [];
  const steps: string[] = [];
  let copilotResponse: CopilotResponse | undefined;

  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const assistant = await complete(messages, true);
      messages.push(assistant);

      const toolCalls = assistant.tool_calls ?? [];

      // No tool calls → the model produced its final answer.
      if (toolCalls.length === 0) {
        const content = assistant.content ?? "";
        // Emit the already-received content word-by-word so the SSE channel
        // carries tokens even when the model answered without using tools.
        if (input.onToken && content) {
          for (const word of content.match(/\S+\s*/g) ?? []) {
            input.onToken(word);
          }
        }
        return { response: content, citations, copilotResponse, steps };
      }

      // Execute all requested tools in parallel.
      const results = await Promise.all(
        toolCalls.map(async (call) => {
          if (call.type !== "function") {
            return { call, output: { error: "Unsupported tool call type" } };
          }
          let args: Record<string, unknown> = {};
          try {
            args = call.function.arguments
              ? JSON.parse(call.function.arguments)
              : {};
          } catch {
            args = {};
          }
          steps.push(call.function.name);
          input.onStep?.(call.function.name);
          const output = await executeTool(call.function.name, args, ctx);
          return { call, output };
        }),
      );

      // Feed results back to the model, harvesting side channels first.
      for (const { call, output } of results) {
        const modelFacing: Record<string, unknown> = { ...output };

        if (Array.isArray(modelFacing.__citations)) {
          citations.push(...(modelFacing.__citations as ToolCitation[]));
          delete modelFacing.__citations;
        }
        if (modelFacing.__copilotResponse) {
          copilotResponse =
            modelFacing.__copilotResponse as CopilotResponse;
          delete modelFacing.__copilotResponse;
        }

        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(modelFacing),
        });
      }

      // A correction preview is a terminal action: stop tool use and let the
      // model write a short contextual intro to the card.
      if (copilotResponse) {
        const finalMsg = await complete(messages, false, input.onToken);
        return {
          response:
            finalMsg.content ??
            "Here is a correction preview based on your request.",
          citations,
          copilotResponse,
          steps,
        };
      }
    }

    // Hit the round cap — force a final text-only answer so we never return
    // a dangling tool-call turn.
    const forced = await complete(messages, false, input.onToken);
    return {
      response:
        forced.content ??
        "I gathered the relevant details but couldn't finish composing a response. Please try rephrasing.",
      citations,
      copilotResponse,
      steps,
    };
  } catch (err) {
    console.error("Compliance agent loop error:", err);
    return {
      response:
        "Sorry — I ran into a problem while working through that. Please try again.",
      citations,
      copilotResponse,
      steps,
    };
  }
}
