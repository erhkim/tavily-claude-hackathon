"use client"
import { useCallback, useState, useRef } from "react"
import Markdown from "react-markdown"
import { ArrowUpRight, LoaderCircle, RefreshCw, Search } from "lucide-react"
import type { Space } from "@/lib/types"
import type { Bounds } from "./area-picker"
type Result = {
  title: string
  markdown: string
  queries: string[]
  sources: { title: string; url: string }[]
  generatedAt: string
  stale?: boolean
}
type Discovery = {
  spaces: Space[]
  added: string[]
  partial: boolean
  queries: string[]
}
type State = {
  discovery?: Discovery
  scanning?: boolean
  data?: Result
  error?: string
  loading?: boolean
}
type Target = { id: string } | { bounds: Bounds }
const key = (target: Target) => JSON.stringify(target)
export function useAnalysis() {
  const [entries, setEntries] = useState<Record<string, State>>({})
  const [listings, setListings] = useState<Space[]>([])
  const running = useRef(new Set<string>())
  const analyze = useCallback(
    async (target: Target, refresh = false, search = refresh) => {
      const k = key(target)
      if (running.current.has(k)) return
      running.current.add(k)
      const update = (value: State) =>
        setEntries((prev) => ({ ...prev, [k]: { ...prev[k], ...value } }))
      const scanning = search && "bounds" in target
      update({ loading: true, scanning, error: undefined })
      const signal = AbortSignal.timeout(120000)
      try {
        if (scanning) {
          const response = await fetch("/api/discover", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(target),
            signal,
          })
          const result = await response.json()
          if (!response.ok) {
            update({
              scanning: false,
              loading: false,
              error: result.error || "Listing search failed.",
            })
            return
          }
          const discovery: Discovery = result
          setListings((prev) =>
            Array.from(
              new Map(
                [...prev, ...discovery.spaces].map((p) => [p.id, p])
              ).values()
            )
          )
          update({ scanning: false, discovery })
        }
        let force = refresh
        while (!signal.aborted) {
          const r = await fetch("/api/analysis", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...target, refresh: force }),
            signal,
          })
          if (r.status === 202) {
            force = false
            await new Promise((resolve) => setTimeout(resolve, 2400))
            continue
          }
          const result = await r.json()
          if (r.ok) update({ data: result, loading: false })
          else
            update({
              error: result.error || "Analysis unavailable. Try again.",
              loading: false,
            })
          return
        }
        throw Error("timeout")
      } catch {
        update({
          scanning: false,
          error:
            "Could not finish this search. Check your connection and retry.",
          loading: false,
        })
      } finally {
        running.current.delete(k)
      }
    },
    []
  )
  return {
    entries,
    analyze,
    listings,
    areaState: (bounds: Bounds) => entries[key({ bounds })],
  }
}
function citations(text: string) {
  return text.replace(
    /(?:\[\d+\]\s*)+$/gm,
    (group) =>
      group.trim().replace(/\]\s*\[/g, ", ") +
      group.slice(group.trimEnd().length)
  )
}
export function Analysis({
  target,
  session,
}: {
  target: Target
  session: ReturnType<typeof useAnalysis>
}) {
  const entry = session.entries[key(target)]
  const report = entry?.data
  const retry = () => session.analyze(target, true)
  if (!report) {
    if (entry?.error)
      return (
        <div role="alert">
          <p>{entry.error}</p>
          <button className="primary" onClick={retry}>
            Retry search
          </button>
        </div>
      )
    return (
      <div className="analysisLoading" role="status">
        <LoaderCircle className="spin" size={18} />
        <span>
          {"id" in target
            ? "Checking what happened to past tenants…"
            : entry?.scanning
              ? "Searching lease ads and checking Seattle addresses…"
              : "Comparing listings and local reporting…"}
        </span>
      </div>
    )
  }
  const queries = [
    ...new Set([...(entry?.discovery?.queries ?? []), ...report.queries]),
  ]
  return (
    <section className="analysis">
      <div className="eyebrow">
        Tavily + Claude
        <button
          title="Run fresh searches"
          aria-label="Refresh analysis"
          disabled={entry?.loading}
          onClick={retry}
        >
          <RefreshCw className={entry?.loading ? "spin" : ""} size={15} />
        </button>
      </div>
      <div className="savedTime" role="status">
        {entry?.loading ? (
          entry?.scanning ? (
            "Searching for additional listings…"
          ) : (
            "Updating saved report…"
          )
        ) : (
          <>
            Saved{" "}
            {new Date(report.generatedAt).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </>
        )}
      </div>
      {(entry?.error || report.stale) && (
        <p role="alert">Refresh failed. Showing the last saved report.</p>
      )}
      <h2>{report.title}</h2>
      <div className="brief">
        <Markdown
          skipHtml
          allowedElements={["p", "strong", "em", "h3", "ul", "ol", "li", "br"]}
          unwrapDisallowed
          components={{
            p: ({ children }) => (
              <p>
                {(Array.isArray(children) ? children : [children]).map(
                  (part, i) => {
                    if (typeof part !== "string") return part
                    const match = part.match(/\[([\d, ]+)\]$/)
                    return match ? (
                      <span key={i}>
                        {part.slice(0, match.index)}
                        <sup>{match[0]}</sup>
                      </span>
                    ) : (
                      part
                    )
                  }
                )}
              </p>
            ),
          }}
        >
          {citations(report.markdown)}
        </Markdown>
      </div>
      <section className="references">
        <h3>Sources</h3>
        <ol>
          {report.sources.map(({ url, title }, i) => (
            <li key={url}>
              <span>[{i + 1}]</span>
              <a
                className="source"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>
                  {!title || /^https?:/.test(title)
                    ? new URL(url).hostname
                    : title}
                </span>
                <ArrowUpRight size={14} />
              </a>
            </li>
          ))}
        </ol>
      </section>
      <details>
        <summary>
          <Search size={13} />
          {queries.length} search queries
        </summary>
        {queries.map((q) => (
          <div key={q}>{q}</div>
        ))}
      </details>
      <p className="muted">
        AI analysis of public records and reporting. Confirm availability with
        the broker.
      </p>
    </section>
  )
}
