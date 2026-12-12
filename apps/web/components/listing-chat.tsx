"use client"

import { useState, useRef, useEffect } from "react"
import {
  ArrowUp,
  ArrowUpRight,
  LoaderCircle,
  MessageCircle,
  RotateCcw,
} from "lucide-react"
import type { Space } from "@/lib/types"

type Turn = {
  question: string
  answer: string
  sources: { number: number; url: string }[]
  searched: boolean
}
type Thread = { turns: Turn[]; pending?: string; error?: string; draft: string }
const empty: Thread = { turns: [], draft: "" }

export function useListingChat(id: string) {
  const [threads, setThreads] = useState<Record<string, Thread>>({})
  const thread = threads[id] ?? empty
  const busy = useRef(new Set<string>())
  function change(update: Partial<Thread>) {
    setThreads((all) => ({
      ...all,
      [id]: { ...(all[id] ?? empty), ...update },
    }))
  }
  async function ask(text: string) {
    const question = text.trim()
    if (!question || busy.current.has(id)) return
    busy.current.add(id)
    change({ pending: question, draft: "", error: undefined })
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          question,
          history: thread.turns.slice(-5).map((t) => ({
            question: t.question,
            answer: t.answer.slice(0, 3000),
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw Error()
      change({
        pending: undefined,
        turns: [...thread.turns, { ...data, question }],
      })
    } catch {
      change({
        pending: undefined,
        draft: question,
        error: "Couldn’t reach the listing assistant. Please try again.",
      })
    } finally {
      busy.current.delete(id)
    }
  }
  return { thread, ask, change }
}

export function ListingChat({
  space,
  chat,
}: {
  space: Space
  chat: ReturnType<typeof useListingChat>
}) {
  const {
    thread: { turns, draft, pending, error },
    ask,
    change,
  } = chat
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = log.current
    if (!el) return
    const last = el.lastElementChild
    if (!pending && !error && turns.length && last) {
      el.scrollTop +=
        last.getBoundingClientRect().top - el.getBoundingClientRect().top - 12
    } else el.scrollTop = el.scrollHeight
  }, [turns, pending, error])
  return (
    <section className="listingChat" aria-label={"Ask about " + space.address}>
      <div className="chatLog" role="log" ref={log}>
        {!turns.length && !pending && (
          <>
            <div className="eyebrow">
              <MessageCircle size={15} /> Claude + Tavily
            </div>
            <h2>Ask the detective</h2>
            <p>Check the listing against tenant records and local reporting.</p>
            {[
              space.flag
                ? "Why is this listing flagged?"
                : "What should I verify before a tour?",
              "Who occupied this space before?",
              "What’s the latest news about this address?",
            ].map((q) => (
              <button key={q} className="suggest" onClick={() => ask(q)}>
                {q}
                <ArrowUpRight size={15} />
              </button>
            ))}
          </>
        )}
        {turns.map((t, i) => (
          <div key={i}>
            <div className="question">{t.question}</div>
            <div className="eyebrow">
              {t.searched
                ? "Claude + Tavily search"
                : "Claude · Listing records"}
            </div>
            <p>{t.answer}</p>
            <div className="chatSources">
              {t.sources.map(({ url, number }) => (
                <a
                  key={url}
                  href={url}
                  className="source"
                  target="_blank"
                  rel="noopener noreferrer"
                  title={url}
                >
                  {number}. {new URL(url).hostname.replace(/^www\./, "")}{" "}
                  <ArrowUpRight size={12} />
                </a>
              ))}
            </div>
          </div>
        ))}
        {pending && (
          <>
            <div className="question">{pending}</div>
            <div className="step">
              <LoaderCircle className="spin" size={16} />
              Checking evidence…
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void ask(draft)
        }}
      >
        <textarea
          rows={2}
          value={draft}
          maxLength={800}
          disabled={!!pending}
          aria-label="Listing question"
          onChange={(e) => change({ draft: e.target.value })}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }
          }}
          placeholder={"Ask about " + space.address + "…"}
        />
        <button
          aria-label="Send question"
          disabled={!draft.trim() || !!pending}
        >
          <ArrowUp size={18} />
        </button>
      </form>
      <div className="chatNote">
        Verify answers with the sources.
        {turns.length > 0 && (
          <button disabled={!!pending} onClick={() => change(emptyThread())}>
            <RotateCcw size={12} />
            Clear chat
          </button>
        )}
      </div>
    </section>
  )
}
function emptyThread() {
  return { ...empty, error: undefined, pending: undefined }
}
