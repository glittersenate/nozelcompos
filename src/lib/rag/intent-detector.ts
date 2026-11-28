import { openai } from "../openai";

export type UserIntent =
  | "legal_explanation"
  | "product_help"
  | "generic_question"
  | "violation_detail"
  | "fix_guidance";

// Simple in-memory cache to avoid re-detecting intent for the same message
const intentCache = new Map<string, UserIntent>();

export async function detectUserIntent(message: string): Promise<UserIntent> {
  const cachedIntent = intentCache.get(message);
  if (cachedIntent) {
    return cachedIntent;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `Classify the user's intent as one of: legal_explanation, product_help, generic_question, violation_detail, fix_guidance.
- legal_explanation: asking about laws, regulations, citations, why something is illegal
- product_help: asking how to use Nozel, how to upload CSV, how to interpret results
- generic_question: small talk, other topics
- violation_detail: asking about a specific violation — what it means, which employee, how severe
- fix_guidance: asking how to fix or remediate a specific violation type
Return ONLY the intent name, nothing else.`,
        },
        {
          role: "user",
          content: message,
        },
      ],
      max_completion_tokens: 10,
      temperature: 0,
    });

    const responseText = completion.choices[0]?.message?.content?.trim() || "";
    let intent: UserIntent = "generic_question";

    if (responseText.includes("legal_explanation")) {
      intent = "legal_explanation";
    } else if (responseText.includes("product_help")) {
      intent = "product_help";
    } else if (responseText.includes("violation_detail")) {
      intent = "violation_detail";
    } else if (responseText.includes("fix_guidance")) {
      intent = "fix_guidance";
    } else if (responseText.includes("generic_question")) {
      intent = "generic_question";
    }

    intentCache.set(message, intent);
    return intent;
  } catch (err: any) {
    console.error("detectUserIntent failed:", err.message || err);
    return "generic_question";
  }
}
