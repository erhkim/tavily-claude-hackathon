import { tavily } from "@tavily/core"

export async function POST(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !==
    "application/json"
  ) {
    return Response.json(
      { error: "Expected application/json" },
      { status: 415 }
    )
  }

  const body = await request.json().catch(() => null)
  const query = typeof body?.query === "string" ? body.query.trim() : ""
  if (!query || query.length > 400) {
    return Response.json(
      { error: "Provide a query between 1 and 400 characters" },
      { status: 400 }
    )
  }

  const apiKey = process.env.TAVILY_API_KEY
  if (!apiKey) {
    return Response.json({ error: "Search is not configured" }, { status: 503 })
  }

  try {
    const { results } = await tavily({ apiKey }).search(query, {
      searchDepth: "basic",
      maxResults: 5,
    })
    return Response.json({
      query,
      results: results.map(({ title, url, content, score }) => ({
        title,
        url,
        content,
        score,
      })),
    })
  } catch {
    return Response.json({ error: "Tavily search failed" }, { status: 502 })
  }
}
