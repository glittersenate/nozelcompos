# Nozel V2 — 3-Pillar Architecture

## System Diagram

```mermaid
graph TD
    User([User Chat Request]) --> Layer3[Layer 3: Copilot & LLM Reasoning]
    Layer3 -->|Query/Intents| Layer1[Layer 1: CA Rules Engine & Parser]
    Layer3 -->|Fetch Previews| Layer2[Layer 2: RAG / Knowledge Base]
    
    subgraph Layer 1: Core Rules (Deterministic)
        direction LR
        Rules[lib/ca-rules.ts]
        Industry[lib/industry-rules.ts]
        Parser[lib/csv-parser.ts]
    end
    
    subgraph Layer 2: Citation Retrieval (RAG)
        direction LR
        Retriever[lib/rag/ca-retriever.ts]
        Cache[lib/law-text-cache.ts]
    end
    
    subgraph Layer 3: Reasoning & Interaction
        direction LR
        Copilot[lib/copilot/]
        ChatAPI[app/api/chat/route.ts]
    end
```

## Components

- **Layer 1 (Core Rules):**
  - California State and City Rules: `lib/ca-rules.ts`
  - Industry Wage Orders & Context: `lib/industry-rules.ts`
  - CSV Ingestion and Mapping: `lib/csv-parser.ts`
- **Layer 2 (Citation Retrieval):**
  - RAG Retriever: `lib/rag/ca-retriever.ts` *(coming in next phase)*
  - Local Citation Tooltip Cache: `lib/law-text-cache.ts`
- **Layer 3 (Reasoning & Interaction):**
  - Copilot Workflows & Intent Parsing: `lib/copilot/`
  - Chat Completion & Prompts: `app/api/chat/route.ts`

## Database Schema

- `copilot_actions` tracks actions and previews
- `copilot_analytics` tracks usage events

## API Contracts

- `POST /api/copilot/preview`
- `POST /api/copilot/generate`
- `POST /api/chat` with copilot routing

## Performance Considerations

- In-memory caching for violation queries
- LRU memoization for intent parsing
- Timeout guards for preview/generate

## Security

- Clerk authentication enforced
- Feature flags limit rollout
- Monitoring endpoint gated by API key

## Roadmap

- Expand CA city minimum wage coverage
- Add pgvector RAG knowledge base (Phase 6)
- New payroll adapters
- Enhanced analytics dashboard
