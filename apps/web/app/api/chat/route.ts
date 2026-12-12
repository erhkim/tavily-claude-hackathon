import Anthropic from "@anthropic-ai/sdk"
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod"
import { tavily } from "@tavily/core"
import { z } from "zod"

import { anthropic, CLAUDE_MODEL } from "@/lib/claude"

const SYSTEM_PROMPT =
  "You are a research assistant. Use the tavily_search tool when the question needs current or factual information from the web, and cite the URLs you relied on."

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const message = typeof body?.message === "string" ? body.message.trim() : ""
  if (!message || message.length > 4000) {
    return Response.json(
      { error: "Provide a message between 1 and 4000 characters" },
      { status: 400 }
    )
  }

  const tavilyKey = process.env.TAVILY_API_KEY
  if (!tavilyKey) {
    return Response.json({ error: "Search is not configured" }, { status: 503 })
  }
  const tvly = tavily({ apiKey: tavilyKey })

  const tavilySearch = betaZodTool({
    name: "tavily_search",
    description:
      "Search the web with Tavily. Returns titles, URLs and content snippets.",
    inputSchema: z.object({
      query: z.string().min(1).max(400).describe("The search query"),
    }),
    run: async ({ query }) => {
      const { results } = await tvly.search(query, {
        searchDepth: "basic",
        maxResults: 5,
      })
      return JSON.stringify(
        results.map(({ title, url, content }) => ({ title, url, content }))
      )
    },
  })

  try {
    const final = await anthropic.beta.messages.toolRunner({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      max_iterations: 8,
      output_config: { effort: "medium" },
      system: SYSTEM_PROMPT,
      tools: [tavilySearch],
      messages: [{ role: "user", content: message }],
    })

    if (final.stop_reason === "refusal") {
      return Response.json(
        { error: "Claude declined this request" },
        { status: 422 }
      )
    }

    const text = final.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
    return Response.json({ answer: text })
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: "Claude is not configured" }, { status: 503 })
    }
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "Rate limited" }, { status: 429 })
    }
    return Response.json({ error: "Claude request failed" }, { status: 502 })
  }
}
