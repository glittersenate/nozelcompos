interface PerplexityResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}

export const perplexity = {
  async search(query: string): Promise<string> {
    const apiKey = process.env.PERPLEXITY_API_KEY;

    if (!apiKey) {
      throw new Error("PERPLEXITY_API_KEY environment variable is not set");
    }

    try {
      const response = await fetch(
        "https://api.perplexity.ai/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "sonar-pro",
            messages: [
              {
                role: "system",
                content:
                  "You are a precise legal research assistant. Provide current, accurate labor law information with specific citations.",
              },
              {
                role: "user",
                content: query,
              },
            ],
            temperature: 0.2,
            max_tokens: 2000,
          }),
          signal: AbortSignal.timeout(30000), // 30 second timeout
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Perplexity API error: ${response.status} - ${errorText}`
        );
      }

      const data: PerplexityResponse = await response.json();

      if (!data.choices || data.choices.length === 0) {
        throw new Error("Perplexity API returned no results");
      }

      return data.choices[0].message.content;
    } catch (error) {
      console.error("Perplexity API error:", error);
      throw new Error(
        `Failed to fetch labor laws: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  },
};
