import { supabaseAdmin } from "@/lib/supabase-admin";

export type CopilotEvent =
  | "command_sent"
  | "preview_shown"
  | "csv_generated"
  | "emails_generated"
  | "error";

interface CopilotEventPayload {
  userId: string;
  analysisId?: string | null;
  eventType: CopilotEvent;
  metadata?: Record<string, any>;
}

async function trackCopilotEvent(payload: CopilotEventPayload): Promise<void> {
  try {
    await supabaseAdmin.from("copilot_analytics").insert({
      user_id: payload.userId,
      analysis_id: payload.analysisId || null,
      event_type: payload.eventType,
      metadata: payload.metadata || null,
    });
  } catch (error) {
    console.error("Copilot analytics error:", error);
  }
}

export async function trackCommandSent(
  userId: string,
  command: string,
  intent: Record<string, any>,
  analysisId?: string | null,
): Promise<void> {
  await trackCopilotEvent({
    userId,
    analysisId,
    eventType: "command_sent",
    metadata: { command, intent },
  });
}

export async function trackPreviewShown(
  userId: string,
  actionId: string,
  preview: Record<string, any>,
  analysisId?: string | null,
): Promise<void> {
  await trackCopilotEvent({
    userId,
    analysisId,
    eventType: "preview_shown",
    metadata: { actionId, preview },
  });
}

export async function trackFileGenerated(
  userId: string,
  actionId: string,
  outputType: "csv_only" | "both",
  metadata?: Record<string, any>,
  analysisId?: string | null,
): Promise<void> {
  const events: CopilotEvent[] = [];
  if (outputType === "csv_only" || outputType === "both") {
    events.push("csv_generated");
  }
  if (outputType === "both") {
    events.push("emails_generated");
  }

  await Promise.all(
    events.map((eventType) =>
      trackCopilotEvent({
        userId,
        analysisId,
        eventType,
        metadata: { actionId, outputType, ...metadata },
      }),
    ),
  );
}

export async function trackError(
  userId: string,
  error: unknown,
  context: Record<string, any>,
  analysisId?: string | null,
): Promise<void> {
  const message = error instanceof Error ? error.message : String(error);
  await trackCopilotEvent({
    userId,
    analysisId,
    eventType: "error",
    metadata: { message, context },
  });
}
