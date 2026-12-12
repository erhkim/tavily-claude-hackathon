import { anthropic } from "@ai-sdk/anthropic"
import { tavily } from "@tavily/core"
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai"
import { z } from "zod"

import { CLAUDE_MODEL } from "@/lib/claude"

const INSTRUCTIONS =
  "You are a research assistant. Use the tavily_search tool when the question needs current or factual information from the web, and cite the URLs you relied on."

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const messages = body?.messages as UIMessage[] | undefined
  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json(
      { error: "Provide a non-empty messages array" },
      { status: 400 }
    )
  }

  const tavilyKey = process.env.TAVILY_API_KEY
  if (!tavilyKey || !process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "Chat is not configured" }, { status: 503 })
  }
  const tvly = tavily({ apiKey: tavilyKey })

  const result = streamText({
    model: anthropic(CLAUDE_MODEL),
    instructions: INSTRUCTIONS,
    messages: await convertToModelMessages(messages),
    providerOptions: { anthropic: { effort: "medium" } },
    stopWhen: isStepCount(8),
    tools: {
      tavily_search: tool({
        description:
          "Search the web with Tavily. Returns titles, URLs and content snippets.",
        inputSchema: z.object({
          query: z.string().min(1).max(400).describe("The search query"),
        }),
        execute: async ({ query }) => {
          const { results } = await tvly.search(query, {
            searchDepth: "basic",
            maxResults: 5,
          })
          return results.map(({ title, url, content }) => ({
            title,
            url,
            content,
          }))
        },
      }),
    },
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  })
}
