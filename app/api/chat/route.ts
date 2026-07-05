import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import { getUser } from "@/lib/db/queries";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { parseIntent, isActionableIntent } from "@/lib/copilot/intent-parser";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import { runComplianceAgent } from "@/lib/copilot/agent";
import { isCopilotEnabledForUser } from "@/lib/feature-flags";
import {
  trackCommandSent,
  trackPreviewShown,
  trackError,
} from "@/lib/analytics";
import OpenAI from "openai";
import { GPT_MODEL } from "@/lib/openai";
import { detectUserIntent, retrieveLaw } from "@/lib/rag";
import { normalizeState } from "@/lib/ca-rules";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface Citation {
  title: string;
  url: string;
  snippet: string;
}

export async function POST(req: NextRequest) {
  let currentUserId: string | null = null;
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    currentUserId = userId;

    // Rate limiting
    const userProfile = await getUser(userId);
    const tier = userProfile?.subscription_status === "active" ? "pro" : "free";
    const rateCheck = rateLimiter.checkRateLimit(userId, tier);
    const rateHeaders = getRateLimitHeaders(
      rateCheck.limit,
      rateCheck.remaining,
      rateCheck.resetAt
    );

    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429, headers: rateHeaders }
      );
    }
    rateLimiter.recordRequest(userId);

    const {
      message,
      chatSessionId,
      analysisId,
      fileUrl,
      metadata = {},
      stream: wantsStream = false,
    } = await req.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 },
      );
    }

    // Get or create chat session
    let sessionId = chatSessionId;
    if (!sessionId) {
      const { data: newSession, error: sessionError } = await supabaseAdmin
        .from("chat_sessions")
        .insert({
          user_id: userId,
          analysis_id: analysisId || null,
          title: message.slice(0, 50) + (message.length > 50 ? "..." : ""),
        })
        .select()
        .single();

      if (sessionError || !newSession) {
        console.error("Error creating chat session:", sessionError);
        return NextResponse.json(
          { error: "Failed to create chat session" },
          { status: 500 },
        );
      }
      sessionId = newSession.id;
    }

    // Save user message
    const { error: userMsgError } = await supabaseAdmin
      .from("chat_messages")
      .insert({
        chat_session_id: sessionId,
        role: "user",
        content: message,
        citations: [],
        file_urls: fileUrl ? [fileUrl] : null,
        metadata,
      });

    if (userMsgError) {
      console.error("Error saving user message:", userMsgError);
      return NextResponse.json(
        { error: "Failed to save message" },
        { status: 500 },
      );
    }

    // Copilot routing (high-confidence commands only)
    try {
      if (analysisId) {
        const copilotEnabled = await isCopilotEnabledForUser(userId);
        if (!copilotEnabled) {
          throw new Error("Copilot disabled for user");
        }

        const intent = parseIntent(message);
        const actionable = isActionableIntent(intent);

        if (actionable) {
          await trackCommandSent(userId, message, intent, analysisId);
          const queryResult = await queryViolations({
            analysisId,
            state: intent.state || undefined,
            violationType: intent.violationType || undefined,
          });

          if (queryResult.violations.length === 0) {
            const noViolationsMessage =
              "No violations found for this query. Try a different state or violation type.";

            const { error: assistantMsgError } = await supabaseAdmin
              .from("chat_messages")
              .insert({
                chat_session_id: sessionId,
                role: "assistant",
                content: noViolationsMessage,
                citations: [],
                file_urls: null,
                metadata: {
                  copilot: true,
                  intent,
                },
              });

            if (assistantMsgError) {
              console.error(
                "Error saving copilot assistant message:",
                assistantMsgError,
              );
            }

            return NextResponse.json({
              success: true,
              chatSessionId: sessionId,
              response: noViolationsMessage,
              citations: [],
            });
          }

          const workflow = await createCorrectionWorkflow(
            {
              analysisId,
              violations: queryResult.violations,
              state: intent.state || undefined,
              violationType: intent.violationType || undefined,
            },
            userId,
            {
              parsedIntent: intent,
              commandText: message,
            },
          );

          await trackPreviewShown(
            userId,
            workflow.actionId!,
            workflow.preview,
            analysisId,
          );

          const copilotResponse = {
            type: "preview",
            preview: workflow.preview,
            actionId: workflow.actionId,
            intent,
          };

          const { error: assistantMsgError } = await supabaseAdmin
            .from("chat_messages")
            .insert({
              chat_session_id: sessionId,
              role: "assistant",
              content: "Here is a correction preview based on your request.",
              citations: [],
              file_urls: null,
              metadata: {
                copilot: true,
                actionId: workflow.actionId,
                preview: workflow.preview,
                intent,
              },
            });

          if (assistantMsgError) {
            console.error(
              "Error saving copilot assistant message:",
              assistantMsgError,
            );
          }

          return NextResponse.json({
            success: true,
            chatSessionId: sessionId,
            response: "Here is a correction preview based on your request.",
            citations: [],
            copilotResponse,
          });
        }
      }
    } catch (copilotError) {
      console.error("Copilot routing error:", copilotError);
      if (currentUserId) {
        await trackError(currentUserId, copilotError, {
          location: "chat_copilot_routing",
          analysisId,
        });
      }
      // Fall through to GPT flow
    }

    // Get chat history for context
    const { data: messages } = await supabaseAdmin
      .from("chat_messages")
      .select("*")
      .eq("chat_session_id", sessionId)
      .order("created_at", { ascending: true })
      .limit(20);

    // Get analysis context if available
    let contextInfo = "";
    let fullViolationContext = "";
    let hasViolations = false;
    let cityFilter: string | undefined = undefined;
    let stateFilter: string | undefined = undefined;
    let checkDate = new Date();

    if (analysisId) {
      console.log("Loading violations for analysisId:", analysisId);
      const { data: analysis } = await supabaseAdmin
        .from("compliance_checks")
        .select("*, violations:violations(*)")
        .eq("id", analysisId)
        .single();

      console.log("Analysis data loaded:", analysis ? "yes" : "no");
      console.log("Violations count:", analysis?.violations?.length || 0);

      if (analysis) {
        checkDate = analysis.created_at ? new Date(analysis.created_at) : new Date();
        const rawEmployees = analysis.raw_data;
        if (rawEmployees && Array.isArray(rawEmployees)) {
          for (const emp of rawEmployees) {
            if (emp.location && !stateFilter) {
              stateFilter = normalizeState(emp.location);
            }
            if (emp.city && !cityFilter) {
              cityFilter = emp.city;
            } else if (emp.location && typeof emp.location === "string" && emp.location.includes(",") && !cityFilter) {
              const parts = emp.location.split(",").map((s: string) => s.trim());
              const potentialCity = parts.find((p: string) => !["CA", "California", "USA"].includes(p));
              if (potentialCity) {
                cityFilter = potentialCity;
              }
            }
            if (cityFilter && stateFilter) {
              break;
            }
          }

          if (!stateFilter && analysis.violations && analysis.violations.length > 0) {
            for (const violation of analysis.violations) {
              const citation = violation.law_citation || "";
              if (citation.includes("CA Labor Code") || citation.includes("IWC")) {
                stateFilter = "CA";
                break;
              }
              if (citation.includes("NY Labor Law")) {
                stateFilter = "NY";
                break;
              }
              if (citation.includes("Ohio Rev") || citation.includes("ORC")) {
                stateFilter = "OH";
                break;
              }
              if (citation.includes("PA Minimum Wage") || citation.includes("43 P.S.")) {
                stateFilter = "PA";
                break;
              }
            }
          }

          if (!stateFilter) {
            console.warn("State could not be detected from employee location or violations. Defaulting to CA.");
            stateFilter = "CA";
          }

          for (const emp of rawEmployees) {
            if (emp.work_schedule && Array.isArray(emp.work_schedule) && emp.work_schedule.length > 0) {
              const firstDate = new Date(emp.work_schedule[0]);
              if (!isNaN(firstDate.getTime())) {
                checkDate = firstDate;
                break;
              }
            }
          }
        }
      }

      if (analysis && analysis.violations && analysis.violations.length > 0) {
        hasViolations = true;
        // Build detailed violation context for the LLM
        const violationsByType: Record<string, any[]> = {};
        const violationsBySeverity: Record<string, any[]> = {};
        const violationsByEmployee: Record<string, any[]> = {};

        for (const v of analysis.violations) {
          if (!violationsByType[v.violation_type])
            violationsByType[v.violation_type] = [];
          violationsByType[v.violation_type].push(v);

          if (!violationsBySeverity[v.severity])
            violationsBySeverity[v.severity] = [];
          violationsBySeverity[v.severity].push(v);

          if (!violationsByEmployee[v.employee_name])
            violationsByEmployee[v.employee_name] = [];
          violationsByEmployee[v.employee_name].push(v);
        }

        // Build quick summary for context injection
        let violationSummary = "COMPLIANCE ANALYSIS CONTEXT:\n";
        violationSummary += `Total Violations: ${analysis.violations_found}\n`;
        violationSummary += `Compliance Score: ${analysis.compliance_score}%\n`;
        violationSummary += `Risk Level: ${analysis.risk_score}%\n\n`;

        // By severity
        violationSummary += "By Severity:\n";
        for (const [severity, viols] of Object.entries(violationsBySeverity)) {
          violationSummary += `- ${severity.toUpperCase()}: ${viols.length} violations\n`;
        }

        violationSummary += "\nViolation Types:\n";
        for (const [type, viols] of Object.entries(violationsByType)) {
          violationSummary += `- ${type.replace(/_/g, " ").toUpperCase()}: ${viols.length} violations\n`;
        }

        // Build full detailed context for specific employee queries
        fullViolationContext = "\n\n=== DETAILED VIOLATION DATABASE ===\n";
        for (const [employee, viols] of Object.entries(violationsByEmployee)) {
          fullViolationContext += `\n**${employee}** (${viols.length} violations):\n`;
          for (const v of viols) {
            fullViolationContext += `  • [${v.severity.toUpperCase()}] ${v.violation_type.replace(/_/g, " ")}\n`;
            fullViolationContext += `    Description: ${v.description}\n`;
            if (v.law_citation) {
              fullViolationContext += `    Law: ${v.law_citation}\n`;
            }
            if (v.penalty_estimate) {
              fullViolationContext += `    Penalty: ${v.penalty_estimate}\n`;
            }
            if (v.suggested_fix) {
              fullViolationContext += `    Fix: ${v.suggested_fix}\n`;
            }
          }
        }

        contextInfo = violationSummary;
        console.log(
          "Context built. Employee count:",
          Object.keys(violationsByEmployee).length,
        );
      } else {
        console.log("No violations found in analysis");
      }
    } else {
      console.log("No analysisId provided to chat endpoint");
    }

    let assistantResponse = "";
    let citations: Citation[] = [];
    let copilotResponse: any = null;
    let agentSteps: string[] = [];

    // Decide whether the agentic path is available for this user.
    let copilotEnabledForChat = false;
    if (analysisId) {
      try {
        copilotEnabledForChat = await isCopilotEnabledForUser(userId);
      } catch {
        copilotEnabledForChat = false;
      }
    }

    if (analysisId && copilotEnabledForChat) {
      // ── Agentic path ──────────────────────────────────────────────────
      // The tool-calling agent has its own RAG (look_up_law) and correction
      // tools, so we skip the inline RAG retrieval and full-violation dump
      // and feed it only the lightweight summary.
      const agentHistory = (messages || [])
        .filter((m: any) => m.role === "user" || m.role === "assistant")
        .map((m: any) => ({ role: m.role, content: m.content }));
      // The current user message was just persisted, so it's the tail of
      // `messages`. Drop it from history — it's passed separately.
      const tail = agentHistory[agentHistory.length - 1];
      if (tail && tail.role === "user" && tail.content === message) {
        agentHistory.pop();
      }

      // ── Streaming variant (opt-in) ────────────────────────────────────
      // When the client asks for a stream, return a live SSE feed: one
      // `step` event per tool as it fires, then a `done` event carrying the
      // same payload the JSON path returns. If the client does NOT ask for a
      // stream, we fall through to the unchanged JSON agent path below.
      if (wantsStream) {
        const sessionForStream = sessionId;
        const encoder = new TextEncoder();
        const sseStream = new ReadableStream({
          async start(controller) {
            const send = (event: Record<string, any>) =>
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
              );

            try {
              const agentResult = await runComplianceAgent({
                message,
                userId,
                analysisId,
                history: agentHistory,
                checkContext: { summary: contextInfo, cityFilter, state: stateFilter || "CA", checkDate },
                onStep: (toolName) => send({ type: "step", tool: toolName }),
                onToken: (token) => send({ type: "token", text: token }),
              });

              const finalResponse =
                agentResult.response ||
                "Sorry, I couldn't generate a response.";
              const finalCitations = agentResult.citations || [];
              const finalSteps = agentResult.steps || [];
              const finalCopilot = agentResult.copilotResponse || null;

              // Persist the assistant message (same shape as the JSON path).
              const { error: saveError } = await supabaseAdmin
                .from("chat_messages")
                .insert({
                  chat_session_id: sessionForStream,
                  role: "assistant",
                  content: finalResponse,
                  citations: finalCitations,
                  file_urls: null,
                  metadata: {
                    ...(finalCopilot
                      ? finalCopilot.type === "preview"
                        ? {
                            copilot: true,
                            actionId: finalCopilot.actionId,
                            preview: finalCopilot.preview,
                            intent: finalCopilot.intent,
                          }
                        : {
                            copilot: true,
                            download: true,
                            downloadSystem: finalCopilot.system,
                            downloadEmployeeCount: finalCopilot.employeeCount,
                            downloadCorrectionCount: finalCopilot.correctionCount,
                            downloads: { csv: finalCopilot.csv },
                          }
                      : {}),
                    ...(finalSteps.length ? { steps: finalSteps } : {}),
                  },
                });
              if (saveError) {
                console.error(
                  "Error saving streamed assistant message:",
                  saveError,
                );
              }

              send({
                type: "done",
                success: true,
                chatSessionId: sessionForStream,
                response: finalResponse,
                citations: finalCitations,
                steps: finalSteps,
                ...(finalCopilot ? { copilotResponse: finalCopilot } : {}),
              });
            } catch (streamErr) {
              console.error("Streaming agent error:", streamErr);
              send({
                type: "error",
                error: "Sorry, I couldn't process your message.",
              });
            } finally {
              controller.close();
            }
          },
        });

        return new Response(sseStream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          },
        });
      }

      const agentResult = await runComplianceAgent({
        message,
        userId,
        analysisId,
        history: agentHistory,
        checkContext: {
          summary: contextInfo,
          cityFilter,
          state: stateFilter || "CA",
          checkDate,
        },
      });

      assistantResponse =
        agentResult.response || "Sorry, I couldn't generate a response.";
      citations = agentResult.citations || [];
      agentSteps = agentResult.steps || [];
      if (agentResult.copilotResponse) {
        copilotResponse = agentResult.copilotResponse;
      }
    } else {
      // ── Fallback path (non-copilot users): original RAG + single GPT call ──
      let ragContext = "";
      if (analysisId) {
        const intent = await detectUserIntent(message);
        if (
          (intent === "legal_explanation" ||
            intent === "violation_detail" ||
            intent === "fix_guidance") &&
          hasViolations
        ) {
          const chunks = await retrieveLaw(message, {
            topK: 6,
            effectiveDate: checkDate,
            city: cityFilter,
            state: stateFilter,
          });
          if (chunks && chunks.length > 0) {
            ragContext = "RELEVANT LAW (retrieved from knowledge base):\n";
            for (const chunk of chunks) {
              ragContext += `[Source: ${chunk.source} | Effective: ${chunk.effective_date}]\n`;
              ragContext += `${chunk.content}\n`;
              ragContext += "---\n";
            }
            ragContext += "\n";
          }
        }
      }

      try {
        const completion = await openai.chat.completions.create({
          model: GPT_MODEL,
          messages: [
            {
              role: "system",
              content: `You are a payroll compliance assistant for Nozel. You specialize in state Labor Codes, Wage Orders, and enforcement. Answer questions using this analysis data:
${ragContext}${contextInfo}${fullViolationContext}
Instructions: When explaining violations, cite the specific law sections provided above. Do not invent citations.`,
            },
            ...(messages?.map((m: any) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            })) || []),
          ],
          max_completion_tokens: 4000,
        });

        assistantResponse =
          completion.choices[0]?.message?.content ||
          "Sorry, I couldn't generate a response.";
      } catch (openaiError) {
        console.error("OpenAI API error:", openaiError);
        throw openaiError;
      }

      // Extract citations from formatted response
      const citationRegex = /\[Citation: (.+?) \| (.+?) \| (.+?)\]/g;
      let match;
      while ((match = citationRegex.exec(assistantResponse)) !== null) {
        citations.push({
          title: match[1],
          url: match[2],
          snippet: match[3],
        });
      }
      // Remove citation markers from response
      assistantResponse = assistantResponse.replace(citationRegex, "").trim();
    }

    // Save assistant response. When the agent produced a correction preview,
    // persist the same copilot metadata the fast-path writes so the card
    // rehydrates on reload.
    const { error: assistantMsgError } = await supabaseAdmin
      .from("chat_messages")
      .insert({
        chat_session_id: sessionId,
        role: "assistant",
        content: assistantResponse,
        citations: citations,
        file_urls: null,
        metadata: {
          ...(copilotResponse
            ? copilotResponse.type === "preview"
              ? {
                  copilot: true,
                  actionId: copilotResponse.actionId,
                  preview: copilotResponse.preview,
                  intent: copilotResponse.intent,
                }
              : {
                  copilot: true,
                  download: true,
                  downloadSystem: copilotResponse.system,
                  downloadEmployeeCount: copilotResponse.employeeCount,
                  downloadCorrectionCount: copilotResponse.correctionCount,
                  downloads: { csv: copilotResponse.csv },
                }
            : {}),
          ...(agentSteps.length ? { steps: agentSteps } : {}),
        },
      });

    if (assistantMsgError) {
      console.error("Error saving assistant message:", assistantMsgError);
    }

    return NextResponse.json({
      success: true,
      chatSessionId: sessionId,
      response: assistantResponse,
      citations,
      ...(agentSteps.length ? { steps: agentSteps } : {}),
      ...(copilotResponse ? { copilotResponse } : {}),
    });
  } catch (error) {
    console.error("Chat API error:", error);
    if (currentUserId) {
      await trackError(currentUserId, error, { location: "chat_handler" });
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
