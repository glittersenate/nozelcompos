import * as fs from "fs";
import * as path from "path";

// Load .env file manually so we have credentials when run via tsx directly
try {
  let envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    envPath = path.resolve(process.cwd(), ".env");
  }
  if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, "utf-8");
    for (const line of envConfig.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const equalsIndex = trimmed.indexOf("=");
      if (equalsIndex === -1) continue;
      const key = trimmed.slice(0, equalsIndex).trim();
      let value = trimmed.slice(equalsIndex + 1).trim();
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
} catch (e) {
  console.warn("Failed to load .env file manually:", e);
}

const { openai } = require("../openai");
const { supabaseAdmin } = require("../supabase-admin");

function getMarkdownFiles(dir: string): string[] {
  let results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getMarkdownFiles(filePath));
    } else if (filePath.endsWith(".md")) {
      results.push(filePath);
    }
  }
  return results;
}

function parseFrontmatter(fileContent: string) {
  const match = fileContent.match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("Invalid frontmatter format: must start and end with --- boundaries");
  }
  const yamlContent = match[1];
  const markdownContent = match[2];

  const metadata: Record<string, any> = {};
  const lines = yamlContent.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIndex = trimmed.indexOf(":");
    if (colonIndex === -1) continue;
    const key = trimmed.slice(0, colonIndex).trim();
    let valueStr = trimmed.slice(colonIndex + 1).trim();

    let value: any = valueStr;
    if (valueStr === "null") {
      value = null;
    } else if (valueStr.startsWith('"') && valueStr.endsWith('"')) {
      value = valueStr.slice(1, -1);
    } else if (valueStr.startsWith("[") && valueStr.endsWith("]")) {
      value = valueStr
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""));
    } else if (!isNaN(Number(valueStr))) {
      value = Number(valueStr);
    }

    metadata[key] = value;
  }

  return { metadata, content: markdownContent.trim() };
}

async function seed() {
  console.log("Starting multi-state law RAG seeding process...");
  const lawsDir = path.resolve(process.cwd(), "lib/rag/laws");
  const files = getMarkdownFiles(lawsDir);
  console.log(`Found ${files.length} law markdown files to seed.`);

  let totalSeeded = 0;

  for (const file of files) {
    const relativePath = path.relative(process.cwd(), file);
    try {
      const fileContent = fs.readFileSync(file, "utf-8");
      const { metadata, content } = parseFrontmatter(fileContent);

      if (!metadata.source || !metadata.version) {
        console.error(`Skipping ${relativePath}: missing source or version in metadata.`);
        continue;
      }

      console.log(`Generating embedding for: ${metadata.source} (${metadata.version})...`);
      const embeddingResponse = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: content,
      });

      const embedding = embeddingResponse.data[0].embedding;

      // Check if same source and version exists
      const { data: existing, error: selectError } = await supabaseAdmin
        .from("law_chunks")
        .select("id")
        .eq("source", metadata.source)
        .eq("version", metadata.version)
        .maybeSingle();

      if (selectError) {
        throw new Error(`Select check failed: ${selectError.message}`);
      }

      if (existing) {
        console.log(`Existing record found for ${metadata.source} v${metadata.version}. Updating all fields...`);
        const { error: updateError } = await supabaseAdmin
          .from("law_chunks")
          .update({
            title: metadata.title,
            jurisdiction: metadata.jurisdiction,
            state: metadata.state,
            city: metadata.city,
            effective_date: metadata.effective_date,
            expires_date: metadata.expires_date,
            keywords: metadata.keywords || [],
            category: metadata.category,
            wage_order: metadata.wage_order,
            section: metadata.section,
            content,
            embedding,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);

        if (updateError) {
          throw new Error(`Update failed: ${updateError.message}`);
        }
      } else {
        console.log(`No existing record. Inserting new chunk for ${metadata.source} v${metadata.version}...`);
        const { error: insertError } = await supabaseAdmin
          .from("law_chunks")
          .insert({
            source: metadata.source,
            title: metadata.title,
            jurisdiction: metadata.jurisdiction,
            state: metadata.state,
            city: metadata.city,
            effective_date: metadata.effective_date,
            expires_date: metadata.expires_date,
            version: metadata.version,
            keywords: metadata.keywords || [],
            category: metadata.category,
            wage_order: metadata.wage_order,
            section: metadata.section,
            content,
            embedding,
          });

        if (insertError) {
          throw new Error(`Insert failed: ${insertError.message}`);
        }
      }

      totalSeeded++;
      console.log(`Successfully processed: ${metadata.source}`);
    } catch (err: any) {
      console.error(`Error processing file ${relativePath}:`, err.message || err);
    }
  }

  console.log(`Seeding complete. Total chunks successfully seeded: ${totalSeeded}`);
}

seed().catch((err) => {
  console.error("Critical failure in seed script:", err);
  process.exit(1);
});
