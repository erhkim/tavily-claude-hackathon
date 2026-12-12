import { z } from "zod"
import { loadCatalog } from "@/lib/catalog"
import { database } from "@/lib/database"
import { discover } from "@/lib/discovery"
import { areaBounds, inside } from "@/lib/selection"

export const maxDuration = 60
const input = z.strictObject({ bounds: areaBounds })
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 })
  const parsed = input.safeParse(await request.json().catch(() => null))
  if (!parsed.success)
    return Response.json(
      { error: "Draw a smaller area in Capitol Hill." },
      { status: 400 }
    )
  const { bounds } = parsed.data
  try {
    const { catalog } = await loadCatalog(true)
    const { found, partial, queries } = await discover(bounds, catalog)
    let added: string[] = []
    if (found.length) {
      // Insert only. Repeated and overlapping searches must preserve case files.
      const { data } = await database()
        .from("properties")
        .upsert(
          found.map(({ id, address, tenants, ...listing }) => ({
            id,
            address,
            listing: { ...listing, tenant_count: tenants.length },
          })),
          { onConflict: "address", ignoreDuplicates: true }
        )
        .select("id")
        .throwOnError()
      added = data.map((row) => row.id)
    }
    const current = await loadCatalog(true)
    return Response.json({
      added,
      partial,
      queries,
      spaces: current.catalog.filter((p) => inside(bounds, p)),
    })
  } catch (e) {
    console.error(
      "Listing discovery failed",
      e instanceof Error ? e.message : "storage"
    )
    return Response.json(
      {
        error:
          "Could not finish the listing search. Retry to check for new listings.",
      },
      { status: 502 }
    )
  }
}
