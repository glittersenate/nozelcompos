import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const perplexityApiKey = process.env.PERPLEXITY_API_KEY;

interface Citation {
  title: string;
  url: string;
  snippet: string;
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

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
        { status: 400 }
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
          { status: 500 }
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
        { status: 500 }
      );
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
    if (analysisId) {
      const { data: analysis } = await supabaseAdmin
        .from("payroll_analyses")
        .select("*, violations:payroll_violations(*)")
        .eq("id", analysisId)
        .single();

      if (analysis && analysis.violations && analysis.violations.length > 0) {
        // Build detailed violation context for the LLM
        const violationsByType: Record<string, any[]> = {};
        const violationsBySeverity: Record<string, any[]> = {};

        for (const v of analysis.violations) {
          if (!violationsByType[v.violation_type])
            violationsByType[v.violation_type] = [];
          violationsByType[v.violation_type].push(v);

          if (!violationsBySeverity[v.severity])
            violationsBySeverity[v.severity] = [];
          violationsBySeverity[v.severity].push(v);
        }

        let violationSummary = "COMPLIANCE VIOLATIONS FOUND:\n";
        violationSummary += `Total Violations: ${analysis.violations_found}\n`;
        violationSummary += `Compliance Score: ${analysis.compliance_score}%\n\n`;

        // By severity
        violationSummary += "By Severity:\n";
        for (const [severity, viols] of Object.entries(violationsBySeverity)) {
          violationSummary += `- ${severity.toUpperCase()}: ${
            viols.length
          } violations\n`;
        }

        violationSummary += "\nViolation Types:\n";
        for (const [type, viols] of Object.entries(violationsByType)) {
          violationSummary += `- ${type.replace(/_/g, " ").toUpperCase()}: ${
            viols.length
          } violations\n`;

          // Show details for each violation type
          for (const v of viols.slice(0, 2)) {
            violationSummary += `  • ${v.employee_name}: ${v.description}\n`;
            if (v.penalty_estimate) {
              violationSummary += `    Penalty: ${v.penalty_estimate}\n`;
            }
          }
          if (viols.length > 2) {
            violationSummary += `  ... and ${viols.length - 2} more\n`;
          }
        }

        contextInfo = `\n\n${violationSummary}`;
      }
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
        }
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
          })
        );
      }
    } else {
      // Use OpenAI for general chat
      const completion = await openai.chat.completions.create({
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content: `You are an expert HR compliance assistant for Nozel. Help users understand labor law violations, compliance requirements, and payroll regulations. Be concise and practical.${contextInfo}

When discussing specific laws or regulations, format your response to include citations like this:
[Citation: Title | URL | Brief description]`,
          },
          ...(messages?.map((m: any) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })) || []),
        ],
        temperature: 0.7,
        max_tokens: 1000,
      });

      assistantResponse =
        completion.choices[0]?.message?.content ||
        "Sorry, I couldn't generate a response.";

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
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
