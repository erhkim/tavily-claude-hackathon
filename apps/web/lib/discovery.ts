import "server-only"
import { createHash } from "node:crypto"
import { tavily } from "@tavily/core"
import { inside, type Bounds } from "./selection"
import type { Space } from "./types"

const domains = [
  "loopnet.com",
  "showcase.com",
  "commercialcafe.com",
  "commercialseattle.com",
  "crexi.com",
  "propertyshark.com",
  "zoomprospector.com",
  "cityfeet.com",
  "orioncp.com",
  "commercialmls.com",
  "kidder.com",
  "tarragon.com",
  "westcoastcommercialrealty.com",
  "gibraltarusa.com",
]

// These street locations guide search terms only. The city's address points
// determine whether an individual property is inside the selected rectangle.
function queries([w, s, e, n]: Bounds) {
  const x = (w + e) / 2,
    y = (s + n) / 2
  const streets: [string, number][] = [
    [y > 47.6194 ? "Broadway E" : "Broadway", Math.abs(x + 122.3209) * 0.674],
    ["15th Ave E", Math.abs(x + 122.3124) * 0.674],
    ["12th Ave", Math.abs(x + 122.3166) * 0.674],
    ["E Pike St", Math.abs(y - 47.6141)],
    ["E Pine St", Math.abs(y - 47.6153)],
    ["E Olive Way", Math.abs(y - 47.6186) + Math.max(0, x + 122.321)],
    ["E Madison St", Math.abs(y - 47.6115 - (x + 122.32) * 0.44)],
    ["19th Ave E", Math.abs(x + 122.307) * 0.674],
    ["E Union St", Math.abs(y - 47.613)],
  ]
  const first = streets.sort((a, b) => a[1] - b[1])[0]![0]
  const other =
    y > 47.6194 && x < -122.318
      ? "Broadway E"
      : y < 47.617 && y > 47.612
        ? "E Pike St"
        : streets[1]![0]
  return [
    ...new Set([
      '"' + first + '" Seattle WA retail space for lease SF',
      other === first || other === "E Pike St"
        ? other === "E Pike St"
          ? 'Seattle WA Capitol Hill "E Pike St" OR "E Pine St" retail restaurant space for lease'
          : 'Capitol Hill Seattle retail storefront lease available "Broadway" "Seattle"'
        : '"' + other + '" Seattle WA retail space for lease SF',
      "Capitol Hill Seattle WA retail space for rent & lease site:showcase.com",
    ]),
  ]
}
const street =
  /(?<![\d–-])\b\d{2,4} +(?:Broadway(?: Ave(?:nue)?)?(?: E(?:ast)?)?|(?:E|East) (?:Pike|Pine|Thomas|Howell|Denny|John|Madison|Mercer|Republican|Union|Harrison|Olive|Roy|Aloha|Prospect|Seneca|Spring) (?:St(?:reet)?|Way)|(?:\d{1,2}(?:st|nd|rd|th)|Bellevue|Summit|Harvard|Boylston|Belmont|Melrose|Minor|Boren|Crawford|Belred) Ave(?:nue)?(?: E(?:ast)?)?)\b/i
function normalize(address: string) {
  return address
    .toLowerCase()
    .replace(/\beast\b/g, "e")
    .replace(/\bavenue\b/g, "ave")
    .replace(/\bstreet\b/g, "st")
    .replace(/broadway ave/, "broadway")
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
}
type Result = { title: string; content: string; url: string }
type Lead = { address: string; url: string; size: number | null }
function leads(r: Result): Lead[] {
  if (!URL.canParse(r.url)) return []
  const url = new URL(r.url)
  if (
    url.protocol !== "https:" ||
    !domains.some((d) => url.hostname === d || url.hostname.endsWith("." + d))
  )
    return []
  const title = r.title.replace(/https?:\/\/\S+/g, "").trim()
  const text = (title + " " + r.content).replace(/\s+/g, " ")
  if (
    !/\b(retail|restaurant|storefront)\b/i.test(text) ||
    !/\b(for (?:rent|lease)|space available|available for lease|leasing|lease rate)\b/i.test(
      text
    ) ||
    /no longer (?:available|advertised)|off market|fully leased|has been leased/i.test(
      text
    )
  )
    return []
  // Directory pages need an explicit retail label on the same row.
  if (
    url.hostname.endsWith("showcase.com") &&
    url.pathname.endsWith("/for-rent")
  ) {
    return [
      ...r.content.matchAll(/Seattle, WA [^\n-]*Retail - ([^\n]+)/gi),
    ].flatMap((m) => {
      const a = m[1]?.match(street)
      return a?.index === 0
        ? [{ address: normalize(a[0]), url: r.url, size: null }]
        : []
    })
  }
  if (
    /\/search\/|\/agent|\/commercial-real-estate\/|\/for-lease\/wa\//i.test(
      url.pathname
    )
  )
    return []
  if (
    /\/(?:office|retail|industrial)\/(?:us|wa)\/|\/cre\/commercial-real-estate|\/parcel\//i.test(
      url.pathname
    )
  )
    return []
  const main = (
    title +
    " " +
    r.content.split(/similar properties|nearby listings|other properties/i)[0]
  ).replace(/\s+/g, " ")
  if (
    !/\b(?:retail|restaurant|storefront)\b/i.test(main) ||
    !/\b(?:for (?:rent|lease)|space available|available for lease|leasing|lease rate)\b/i.test(
      main
    )
  )
    return []
  const match = title.match(street) ?? r.content.slice(0, 170).match(street)
  if (!match || /\d\s*[-–]\s*$/.test(match.input?.slice(0, match.index) ?? ""))
    return []
  const address = normalize(match[0])
  if (!/seattle/i.test(text + " " + url.pathname)) return []
  const slug = url.pathname.replace(/[-_]/g, " ").match(street)
  if (slug && address !== normalize(slug[0])) return []
  const sizes = [
    ...new Set(
      [
        ...main.matchAll(
          /(?<![\d.,-])\b(\d{1,2},\d{3}|\d{3,5})\s*(?:SF|sq\.?\s*ft\.?|square feet)\b/gi
        ),
      ].map((m) => Number(m[1]?.replace(",", "")))
    ),
  ]
  const size =
    sizes.length === 1 &&
    /(?:\b(?:available|lease|space|suite|retail|restaurant)\D{0,20}[\d,]+\s*(?:SF|sqft)|[\d,]+\s*(?:SF|sqft)\D{0,24}(?:retail|available|restaurant|space|suite))/i.test(
      main
    ) &&
    !/\d\s*[-–]\s*\d/.test(text.replace(/\d{3}-\d{3}-\d{4}/g, ""))
      ? sizes[0]!
      : null
  return [{ address, url: r.url, size }]
}

async function locate(lead: Lead, bounds: Bounds): Promise<Space | null> {
  const params = new URLSearchParams({
    SingleLine: lead.address,
    outSR: "4326",
    f: "json",
    maxLocations: "1",
  })
  const res = await fetch(
    "https://gisdata.seattle.gov/cosgis/rest/services/locators/AddressPoints/GeocodeServer/findAddressCandidates?" +
      params,
    { signal: AbortSignal.timeout(5000) }
  )
  if (!res.ok) throw Error("City locator unavailable")
  const response = await res.json()
  if (!Array.isArray(response.candidates))
    throw Error("City locator unavailable")
  const point = response.candidates[0]
  if (
    !point ||
    point.score !== 100 ||
    normalize(point.address.split(",")[0]) !== lead.address
  )
    return null
  const coords = { lng: point.location.x, lat: point.location.y }
  if (!inside(bounds, coords)) return null
  const discoveredAt = new Date().toISOString()
  const id =
    "lead-" +
    createHash("sha256").update(lead.address).digest("hex").slice(0, 16)
  return {
    ...lead,
    id,
    ...coords,
    discoveredAt,
    type: "Retail",
    flag: false,
    tenants: [],
    headline: "Retail lease lead",
    detail:
      "A commercial leasing ad references " +
      lead.address +
      ". The city address matches this location. The exact suite and current availability still need confirmation.",
    evidence: lead.url,
    question:
      "Which suite is still available at " +
      lead.address +
      ", and can I see the current floor plan and lease terms?",
  }
}

export async function discover(bounds: Bounds, known: Space[]) {
  if (!process.env.TAVILY_API_KEY) throw Error("Missing search configuration")
  const api = tavily({ apiKey: process.env.TAVILY_API_KEY })
  const terms = queries(bounds)
  const searches = await Promise.allSettled(
    terms.map((query) =>
      api.search(query, {
        searchDepth: "basic",
        maxResults: 10,
        timeout: 10,
        includeDomains: domains,
      })
    )
  )
  const results = searches.flatMap((s) =>
    s.status === "fulfilled" ? s.value.results : []
  )
  if (searches.every((s) => s.status === "rejected"))
    throw Error("Search unavailable")
  const existing = new Set(known.map((p) => normalize(p.address)))
  const candidates = new Map<string, Lead>()
  for (const lead of results.flatMap(leads)) {
    if (!existing.has(lead.address) && !candidates.has(lead.address))
      candidates.set(lead.address, lead)
  }
  const found: Space[] = []
  let failed = 0
  const queue = [...candidates.values()].slice(0, 18)
  // Bound parallel calls to Seattle's public locator.
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const lead = queue.shift()!
        try {
          const space = await locate(lead, bounds)
          if (space) found.push(space)
        } catch {
          failed++
        }
      }
    })
  )
  if (failed && failed === Math.min(18, candidates.size))
    throw Error("Address lookup unavailable")
  return {
    found,
    partial: failed > 0 || searches.some((s) => s.status === "rejected"),
    queries: terms,
  }
}
