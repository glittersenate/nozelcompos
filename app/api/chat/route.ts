import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase";
import { parseIntent, isActionableIntent } from "@/lib/copilot/intent-parser";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import { isCopilotEnabledForUser } from "@/lib/feature-flags";
import {
  trackCommandSent,
  trackPreviewShown,
  trackError,
} from "@/lib/analytics";
import OpenAI from "openai";
import { GPT_MODEL } from "@/lib/openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const perplexityApiKey = process.env.PERPLEXITY_API_KEY;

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

    const {
      message,
      chatSessionId,
      analysisId,
      usePerplexity = false,
      fileUrl,
      metadata = {},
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
            workflow.actionId,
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
    if (analysisId) {
      console.log("Loading violations for analysisId:", analysisId);
      const { data: analysis } = await supabaseAdmin
        .from("compliance_checks")
        .select("*, violations:violations(*)")
        .eq("id", analysisId)
        .single();

      console.log("Analysis data loaded:", analysis ? "yes" : "no");
      console.log("Violations count:", analysis?.violations?.length || 0);

      if (analysis && analysis.violations && analysis.violations.length > 0) {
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

    if (usePerplexity && perplexityApiKey) {
      // Use Perplexity for research-heavy queries
      const perplexityResponse = await fetch(
        "https://api.perplexity.ai/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${perplexityApiKey}`,
          },
          body: JSON.stringify({
            model: "sonar-pro",
            messages: [
              {
                role: "system",
                content: `You are an expert HR compliance assistant for Nozel. Help users understand labor law violations, compliance requirements, and payroll regulations. Provide accurate, cited information.${contextInfo}`,
              },
              ...(messages?.map((m: any) => ({
                role: m.role,
                content: m.content,
              })) || []),
            ],
            temperature: 0.2,
            return_citations: true,
          }),
        },
      );

      const perplexityData = await perplexityResponse.json();
      assistantResponse =
        perplexityData.choices?.[0]?.message?.content ||
        "Sorry, I couldn't generate a response.";

      // Extract citations from Perplexity response
      if (perplexityData.citations && Array.isArray(perplexityData.citations)) {
        citations = perplexityData.citations.map(
          (url: string, idx: number) => ({
            title: `Source ${idx + 1}`,
            url,
            snippet: "",
          }),
        );
      }
    } else {
      // Use OpenAI for general chat
      console.log(
        "Calling GPT-4o with system prompt length:",
        `${contextInfo}${fullViolationContext}`.length,
      );

      try {
        const completion = await openai.chat.completions.create({
          model: GPT_MODEL,
          messages: [
            {
              role: "system",
              content: `You are an HR compliance assistant. Answer questions using this analysis data:
${contextInfo}${fullViolationContext}
Instructions: Answer using the database above. Be direct and cite laws when discussing violations.`,
            },
            ...(messages?.map((m: any) => ({
              role: m.role as "user" | "assistant",
              content: m.content,
            })) || []),
          ],
          max_completion_tokens: 4000,
        });

        console.log("GPT-5 response received:", {
          finish_reason: completion.choices[0]?.finish_reason,
          content_length: completion.choices[0]?.message?.content?.length || 0,
          has_content: !!completion.choices[0]?.message?.content,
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

    // Save assistant response
    const { error: assistantMsgError } = await supabaseAdmin
      .from("chat_messages")
      .insert({
        chat_session_id: sessionId,
        role: "assistant",
        content: assistantResponse,
        citations: citations,
        file_urls: null,
      });

    if (assistantMsgError) {
      console.error("Error saving assistant message:", assistantMsgError);
    }

    return NextResponse.json({
      success: true,
      chatSessionId: sessionId,
      response: assistantResponse,
      citations,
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
