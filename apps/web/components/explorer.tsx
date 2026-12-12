"use client"
import { brandName, caseNumber } from "@/lib/identity"
import Image from "next/image"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Bookmark,
  MapPin,
  MessageCircle,
  Search,
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  FileSearch,
  History,
  Flag,
  Map as MapIcon,
  List,
  X,
  Info,
  LoaderCircle,
  Check,
  BookOpen,
  Store,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import type { Space, Job } from "@/lib/types"
import { ListingChat, useListingChat } from "./listing-chat"
import { Analysis, useAnalysis } from "./analysis"
import type { Bounds } from "./area-picker"
import StreetMap from "./street-map"
type Tenant = Space["tenants"][number]
const normalized = (name: string) => name.toLowerCase().split("(")[0]!.trim()
const sqft = (s: Space) =>
  s.size ? s.size.toLocaleString("en-US") + " sq ft" : "Size unconfirmed"
const working = (status?: string) =>
  ["starting", "pending", "synthesizing"].includes(status || "")
function Source({ url, label }: { url: string; label?: string }) {
  return (
    <a className="source" href={url} target="_blank" rel="noopener noreferrer">
      {label || new URL(url).hostname.replace(/^www\./, "")}{" "}
      <ArrowUpRight size={14} />
    </a>
  )
}
function Picture({ p }: { p: Space }) {
  if (!p.photoSource)
    return (
      <span className="leadIcon" aria-hidden="true">
        <Store size={36} />
      </span>
    )
  return (
    <Image
      unoptimized
      loading="eager"
      fill
      src={"/spaces/" + p.id + ".webp"}
      alt={p.address + " reference photo"}
      sizes="420px"
    />
  )
}

export default function Explorer({
  spaces: seed,
  initial,
}: {
  spaces: Space[]
  initial: Record<string, Job>
}) {
  const [bounds, setBounds] = useState<Bounds>()
  const session = useAnalysis()
  const discovery = bounds ? session.areaState(bounds)?.discovery : undefined
  const { listings } = session
  const all = useMemo(() => {
    const merged = new Map(seed.map((p) => [p.id, p]))
    for (const p of listings) if (!merged.has(p.id)) merged.set(p.id, p)
    return Array.from(merged.values())
  }, [seed, listings])
  const [filter, setFilter] = useState("All")
  const [query, setQuery] = useState("")
  const [active, pick] = useState("")
  const [hover, setHover] = useState("")
  const [saved, setSaved] = useState<string[]>([])
  const [only, setOnly] = useState(false)
  const [mobileMap, setMobileMap] = useState(false)
  const chat = useListingChat(active)
  const [tab, setTab] = useState("Overview")
  const [tenant, setTenant] = useState<Tenant>()
  const [jobs, setJobs] = useState(initial)
  const [help, setHelp] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const side = useRef<HTMLDivElement>(null)
  const inFlight = useRef(new Set<string>())
  const spaces = useMemo(
    () =>
      all.map((p) => {
        const extra = jobs[p.id]?.report?.tenants ?? []
        const names = new Set(p.tenants.map((t) => normalized(t.name)))
        return {
          ...p,
          tenants: [
            ...p.tenants,
            ...extra.filter((t) => {
              const name = normalized(t.name)
              if (names.has(name)) return false
              names.add(name)
              return true
            }),
          ],
        }
      }),
    [all, jobs]
  )
  const s = spaces.find((p) => p.id === active)
  const current = jobs[active]
  const filtered = useMemo(
    () =>
      spaces.filter(
        (p) =>
          (!bounds ||
            (p.lng >= bounds[0] &&
              p.lng <= bounds[2] &&
              p.lat >= bounds[1] &&
              p.lat <= bounds[3])) &&
          (!only || saved.includes(p.id)) &&
          (filter === "All" ||
            filter === p.type ||
            (filter === "Flagged" && p.flag)) &&
          [p.address, ...p.tenants.map((t) => t.name)]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase())
      ),
    [spaces, filter, query, saved, only, bounds]
  )
  const open = useCallback((id: string) => {
    pick(id)
    setHover("")
    setTab("Overview")
    setMobileMap(false)
    side.current?.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("saved-spaces") || "[]")
      if (Array.isArray(ids)) setSaved(ids)
    } catch {}
  }, [])
  const { analyze } = session
  // Restore a shared or reloaded report without opening other properties.
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const id = hash.get("case")
    const box = hash.get("area")?.split(",").map(Number)
    if (id && seed.some((p) => p.id === id)) {
      pick(id)
      setTab("Analysis")
      void analyze({ id })
    } else if (box?.length === 4 && box.every(Number.isFinite)) {
      const [w, s, e, n] = box as Bounds
      if (w < e && s < n && w >= -123 && e <= -122 && s >= 47 && n <= 48) {
        const bounds: Bounds = [w, s, e, n]
        setBounds(bounds)
        void analyze({ bounds })
      }
    }
    setRestored(true)
  }, [analyze, seed])
  useEffect(() => {
    if (!restored) return
    const hash =
      active && tab === "Analysis"
        ? "#case=" + active
        : bounds
          ? "#area=" + bounds.join(",")
          : ""
    if (window.location.hash !== hash)
      window.history.replaceState(
        null,
        "",
        location.pathname + location.search + hash
      )
  }, [active, bounds, tab, restored])

  function toggle(id: string) {
    const next = saved.includes(id)
      ? saved.filter((v) => v !== id)
      : [...saved, id]
    setSaved(next)
    try {
      localStorage.setItem("saved-spaces", JSON.stringify(next))
    } catch {}
    if (only && active === id) open("")
  }
  const run = useCallback(async (id: string, start = false) => {
    if (inFlight.current.has(id)) return
    inFlight.current.add(id)
    if (start) setJobs((j) => ({ ...j, [id]: { status: "starting" } }))
    try {
      const response = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, start }),
      })
      let result = await response.json()
      if (result.status === "ready") {
        setJobs((j) => ({ ...j, [id]: { status: "synthesizing" } }))
        const final = await fetch("/api/investigate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, finish: true }),
        })
        result = await final.json()
        if (!final.ok) result = { status: "failed", error: result.error }
      }
      setJobs((j) =>
        j[id]?.status === result.status && result.status === "pending"
          ? j
          : {
              ...j,
              [id]: response.ok
                ? result
                : { status: "failed", error: result.error },
            }
      )
    } catch {
      setJobs((j) => ({
        ...j,
        [id]: { status: "failed", error: "Connection interrupted. Try again." },
      }))
    } finally {
      inFlight.current.delete(id)
    }
  }, [])
  useEffect(() => {
    const timer = setInterval(
      () =>
        Object.entries(jobs).forEach(([id, j]) => {
          if (working(j.status)) void run(id)
        }),
      4000
    )
    return () => clearInterval(timer)
  }, [jobs, run])
  function bookmark(p: Space) {
    const isSaved = saved.includes(p.id)
    return (
      <button
        aria-label={(isSaved ? "Unsave " : "Save ") + p.address}
        aria-pressed={isSaved}
        className="save"
        onClick={() => toggle(p.id)}
      >
        <Bookmark fill={isSaved ? "currentColor" : "none"} size={19} />
      </button>
    )
  }
  function select(b: Bounds | null) {
    reset()
    if (b) {
      setBounds(b)
      void session.analyze({ bounds: b }, false, true)
    }
  }
  function reset(showSaved = false) {
    setBounds(undefined)
    open("")
    setFilter("All")
    setOnly(showSaved)
    setQuery("")
  }
  function show(t?: Tenant) {
    setTenant(t)
    setHelp(!t)
    dialog.current?.showModal()
  }
  const running = Object.keys(jobs).find((id) => working(jobs[id]?.status))
  return (
    <main>
      <header>
        <button aria-label={brandName} className="logo" onClick={() => reset()}>
          <Image width={43} height={43} alt="" src="/icon.svg" />
          <span>
            Storefront <b>Detective</b>
          </span>
        </button>
        <div className="place">Commercial lease investigations</div>
        <div className="actions">
          {running && (
            <button
              className="activity"
              onClick={() => {
                open(running)
                setTab("Research")
              }}
            >
              <LoaderCircle className="spin" size={16} /> Researching
            </button>
          )}
          <button
            aria-label="Saved listings"
            aria-pressed={only}
            onClick={() => reset(!only)}
          >
            <Bookmark size={17} fill={only ? "currentColor" : "none"} />{" "}
            <span>Saved</span>
            <b>{saved.length}</b>
          </button>
          <button aria-label="How it works" onClick={() => show()}>
            <Info size={18} />
            <span>How it works</span>
          </button>
        </div>
      </header>
      <section className={"workspace" + (mobileMap ? " mobileMap" : "")}>
        <aside ref={side}>
          {!s ? (
            <>
              {bounds ? (
                <div className="areaPanel">
                  <button className="exitArea" onClick={() => reset()}>
                    <ArrowLeft size={16} /> All listings
                  </button>
                  <div className="areaHeading">
                    <h1>Area analysis</h1>
                    <span>
                      {filtered.length}{" "}
                      {filtered.length === 1 ? "listing" : "listings"}
                    </span>
                  </div>
                  <p className="muted">
                    {discovery
                      ? discovery.added.length
                        ? discovery.added.length +
                          (discovery.added.length === 1
                            ? " new listing added"
                            : " new listings added") +
                          " to the shared map."
                        : "No new listings matched this area."
                      : "Only pins inside your selection are shown."}
                    {discovery?.partial && " Some sources were unavailable."}
                  </p>
                  {discovery?.spaces
                    .filter((p) => discovery.added.includes(p.id))
                    .map((p) => (
                      <button
                        className="newLead"
                        key={p.id}
                        onClick={() => open(p.id)}
                      >
                        <Store size={16} />
                        {p.address}
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  <Analysis target={{ bounds }} session={session} />
                  {filtered.length > 0 && <h3>In this area</h3>}
                </div>
              ) : (
                <div className="browse">
                  <div className="eyebrow district">
                    <MapPin size={13} />
                    Capitol Hill, Seattle
                  </div>
                  <h1>{only ? "Saved listings" : "Who was here before?"}</h1>
                  <p className="intro">
                    {only
                      ? "Revisit the tenant history and evidence for your saved storefronts."
                      : "Trace past tenants, see why they left, and check what the listing leaves out before you sign."}
                  </p>
                  <label className="search">
                    <Search size={18} />
                    <input
                      aria-label="Search addresses or tenants"
                      placeholder="Search an address or past tenant"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {query && (
                      <button
                        aria-label="Clear search"
                        onClick={() => setQuery("")}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </label>
                  <nav>
                    {["All", "Retail", "Restaurant", "Flagged"].map((f) => (
                      <button
                        key={f}
                        aria-pressed={filter === f}
                        onClick={() => setFilter(f)}
                      >
                        {f === "Flagged" && <Flag size={13} />}
                        {f}
                      </button>
                    ))}
                  </nav>
                </div>
              )}
              {!bounds && (
                <div className="caseCount eyebrow">
                  {filtered.length}{" "}
                  {filtered.length === 1 ? "case file" : "case files"}
                  <span>{filtered.filter((p) => p.flag).length} flagged</span>
                </div>
              )}
              {filtered.map((p) => (
                <article
                  key={p.id}
                  onMouseEnter={() => setHover(p.id)}
                  onMouseLeave={() => setHover("")}
                >
                  <button className="row" onClick={() => open(p.id)}>
                    <span className="thumb">
                      <Picture p={p} />
                      <span className="caseLabel">#{caseNumber(p.id)}</span>
                    </span>
                    <span className="text">
                      <strong>{p.address}</strong>
                      <span>
                        {p.type} <i /> {sqft(p)}
                      </span>
                      {p.flag ? (
                        <em>
                          <Flag size={12} fill="currentColor" />
                          {p.headline}
                        </em>
                      ) : working(jobs[p.id]?.status) ? (
                        <em>
                          <LoaderCircle size={12} className="spin" />
                          Researching
                        </em>
                      ) : (
                        <em className="neutral">
                          <History size={14} />
                          {p.tenants.length
                            ? p.tenants.length +
                              " tenant record" +
                              (p.tenants.length > 1 ? "s" : "")
                            : "History unverified"}
                        </em>
                      )}
                    </span>
                  </button>
                  {bookmark(p)}
                </article>
              ))}
              {!filtered.length && !bounds && (
                <div className="empty">
                  <Store />
                  <h3>No matching spaces</h3>
                  <Button onClick={() => reset()}>Show all listings</Button>
                </div>
              )}
              <footer>
                Listings are shared leads. Confirm availability directly with
                the broker.
              </footer>
            </>
          ) : (
            <div
              className={tab === "Ask" ? "detail asking" : "detail"}
              key={s.id}
            >
              <div className="back">
                <button onClick={() => open("")}>
                  <ArrowLeft size={16} />
                  {bounds ? "Area analysis" : "All listings"}
                </button>
                {bookmark(s)}
              </div>
              {s.photoSource && (
                <div className="hero">
                  <Picture p={s} />
                  <Source url={s.photoSource} label="Photo source" />
                </div>
              )}
              <div className="pad">
                <div className="eyebrow caseTitle">
                  Case #{caseNumber(s.id)} &nbsp; / &nbsp; Capitol Hill
                </div>
                <h1>{s.address}</h1>
                <div className="facts">
                  {s.type} <i /> {sqft(s)}{" "}
                  <Source label="Listing" url={s.url} />
                </div>
                <nav className="tabs">
                  {["Overview", "History", "Analysis", "Research", "Ask"].map(
                    (t) => (
                      <button
                        key={t}
                        aria-pressed={tab === t}
                        onClick={() => {
                          if (t === "Analysis")
                            void session.analyze({ id: s.id })
                          setTab(t)
                          side.current?.scrollTo(0, 0)
                        }}
                      >
                        {t === "Ask" && <MessageCircle size={14} />} {t}
                        {t === "Research" && working(current?.status) && (
                          <LoaderCircle size={13} className="spin" />
                        )}
                      </button>
                    )
                  )}
                </nav>
                {tab === "Analysis" && (
                  <Analysis target={{ id: s.id }} session={session} />
                )}
                {tab === "Ask" && <ListingChat space={s} chat={chat} />}
                {tab === "Overview" && (
                  <>
                    <section className={s.flag ? "finding flagged" : "finding"}>
                      <div className="eyebrow">
                        <Flag size={14} />
                        {s.flag ? "Listing conflict" : "Listing note"}
                      </div>
                      <h2>{s.headline}</h2>
                      <p>{s.detail}</p>
                      <Source url={s.evidence} />
                    </section>
                    <h3>Before you sign</h3>
                    <p>{s.question}</p>
                    <button
                      className="primary"
                      onClick={() => {
                        setTab("Research")
                        if (!current) void run(s.id, true)
                      }}
                    >
                      <FileSearch size={17} />
                      {current?.report
                        ? "Read investigation"
                        : working(current?.status)
                          ? "View progress"
                          : "Investigate this space"}
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
                {tab === "History" && (
                  <>
                    <h3>Tenant timeline</h3>
                    {s.tenants.length === 0 ? (
                      <p>
                        No tenant has been verified for this exact space. Check
                        the research for additional leads.
                      </p>
                    ) : (
                      s.tenants.map((t) => (
                        <button
                          key={t.name}
                          className="timeline"
                          onClick={() => show(t)}
                        >
                          <span>
                            <small>{t.dates}</small>
                            <strong>{t.name}</strong>
                            {t.event}
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      ))
                    )}
                    <p className="muted">
                      Records may be incomplete. A business leaving a space does
                      not establish financial failure.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => setTab("Research")}
                    >
                      View research
                    </Button>
                  </>
                )}
                {tab === "Research" && (
                  <div className="report">
                    <div className="eyebrow">
                      <BookOpen size={14} /> Tavily Research + Claude
                    </div>
                    {current?.report ? (
                      <>
                        <h2>Case #{caseNumber(s.id)} findings</h2>
                        <p>{current.report.summary}</p>
                        {current.report.findings.map((f, i) => (
                          <div className="cite" key={i}>
                            <p>{f.claim}</p>
                            <Source url={f.url} />
                          </div>
                        ))}
                        <h3>Ask the broker</h3>
                        <p>{current.report.question}</p>
                        <p className="muted">
                          AI-generated findings. Check linked evidence before
                          relying on a claim.
                        </p>
                      </>
                    ) : working(current?.status) ? (
                      <div aria-live="polite">
                        <h3>Investigation underway</h3>
                        {[
                          "Submit the address",
                          "Search public sources with Tavily",
                          "Analyze evidence with Claude",
                        ].map((label, i) => {
                          const step = [
                            "starting",
                            "pending",
                            "synthesizing",
                          ].indexOf(current!.status)
                          return (
                            <div className="step" key={label}>
                              {step === i ? (
                                <LoaderCircle className="spin" size={17} />
                              ) : step > i ? (
                                <Check size={17} />
                              ) : (
                                <History size={17} />
                              )}
                              {label}
                            </div>
                          )
                        })}
                        <p>
                          Keep exploring. This report will be saved to the
                          property.
                        </p>
                      </div>
                    ) : (
                      <>
                        <h3>Trace the storefront</h3>
                        <p>
                          Search local reporting, past occupants and public
                          records for evidence the listing may have missed.
                        </p>
                        {current?.status === "failed" && (
                          <p role="alert">
                            {current.error ||
                              "Research stopped. Try again shortly."}
                          </p>
                        )}
                        <button
                          className="primary"
                          onClick={() => run(s.id, true)}
                        >
                          <FileSearch size={17} />
                          Start investigation
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
        <StreetMap
          spaces={filtered}
          active={active}
          hover={hover}
          onPick={open}
          bounds={bounds}
          select={select}
        />
        <button className="switch" onClick={() => setMobileMap(!mobileMap)}>
          {mobileMap ? (
            <>
              <List size={16} />
              List
            </>
          ) : (
            <>
              <MapIcon size={16} />
              Map
            </>
          )}
        </button>
      </section>
      <dialog
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
      >
        <div className="modal">
          <button
            aria-label="Close"
            className="close"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
          {help ? (
            <>
              <div className="eyebrow">{brandName} / Seattle</div>
              <h2>What happened at this address?</h2>
              <p>
                These Capitol Hill addresses appeared in lease materials. Pins
                show approximate locations and advertised or reported floor
                areas. Photos may show earlier tenants.
              </p>
              <h3>What’s flagged?</h3>
              <p>
                A second source raises questions about the listing. Open the
                overview to compare evidence, then select a tenant in History to
                inspect the record.
              </p>
              <h3>Analyze a block</h3>
              <p>
                Choose Analyze area on the map and drag a box or tap two
                corners. Tavily searches lease ads and we save matching Seattle
                addresses to the shared map. Open Analysis on a listing to check
                reported reasons for past closures.
              </p>
              <h3>Go deeper</h3>
              <p>
                Tavily researches an address and Claude prepares a cited brief.
                Reports are shared across visitors. Bookmarks stay on this
                device.
              </p>
            </>
          ) : (
            tenant && (
              <>
                <div className="eyebrow">{s?.address}</div>
                <h2>{tenant.name}</h2>
                <b>
                  {tenant.dates} · {tenant.event}
                </b>
                <p>{tenant.detail}</p>
                <Source url={tenant.url} />
              </>
            )
          )}
        </div>
      </dialog>
    </main>
  )
}
