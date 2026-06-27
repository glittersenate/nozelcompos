import { openai } from "../openai";
import { supabaseAdmin } from "../supabase-admin";
import { CALawChunk } from "../../types/api";

export async function retrieveCALaw(
  query: string,
  options?: { topK?: number; effectiveDate?: Date; city?: string }
): Promise<CALawChunk[]> {
  try {
    const topK = options?.topK ?? 6;
    const effectiveDate = options?.effectiveDate;
    const filterEffectiveDate = effectiveDate
      ? effectiveDate.toISOString().split("T")[0]
      : null;
    const filterCity = options?.city || null;

    // Generate query embedding
    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: query,
    });

    const queryEmbedding = embeddingResponse.data[0].embedding;

    // Call Supabase RPC match_ca_law_chunks
    const { data, error } = await supabaseAdmin.rpc("match_ca_law_chunks", {
      query_embedding: queryEmbedding,
      match_count: topK,
      filter_effective_date: filterEffectiveDate,
      filter_city: filterCity,
    });

    if (error) {
      console.error("Supabase match_ca_law_chunks RPC failed:", error.message);
      return [];
    }

    if (!data) {
      return [];
    }

    // Map database fields to CALawChunk structure
    return data.map((row: any) => ({
      id: row.id,
      source: row.source,
      title: row.title,
      jurisdiction: row.jurisdiction,
      state: row.state,
      city: row.city || undefined,
      effective_date: row.effective_date,
      expires_date: row.expires_date || undefined,
      version: row.version,
      keywords: row.keywords || [],
      category: row.category,
      wage_order: row.wage_order || undefined,
      section: row.section || undefined,
      content: row.content,
      similarity: row.similarity,
    }));
  } catch (err: any) {
    console.error("retrieveCALaw failed:", err.message || err);
    return [];
  }
}
