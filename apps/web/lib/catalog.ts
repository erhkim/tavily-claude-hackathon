import cached from "@/data/reports.json"
import spaces from "@/data/properties.json"
import { database } from "@/lib/database"
import type { Job, Space } from "@/lib/types"

export async function loadCatalog(strict = false) {
  const jobs: Record<string, Job> = { ...cached }
  let catalog: Space[] = spaces
  try {
    const { data } = await database()
      .from("properties")
      .select(
        "id,address,listing,tenants(name,record),investigations(status,report)"
      )
      .abortSignal(AbortSignal.timeout(5000))
      .throwOnError()
    const all = new Map<string, Space>(spaces.map((p) => [p.id, p]))
    for (const row of data) {
      const space = all.get(row.id)
      const job = Array.isArray(row.investigations)
        ? row.investigations[0]
        : row.investigations
      if (job) jobs[row.id] = job
      const tenants: Space["tenants"] = row.tenants.map((t) => ({
        ...t.record,
        name: t.name,
      }))
      const rank = (name: string) =>
        space?.tenants.findIndex((t) => t.name === name) ?? -1
      tenants.sort((a, b) => rank(a.name) - rank(b.name))
      all.set(row.id, {
        ...space,
        ...row.listing,
        id: row.id,
        address: row.address,
        tenants,
      })
    }
    catalog = Array.from(all.values())
  } catch (error) {
    if (strict) throw error
    console.warn("Using bundled storefront records")
  }
  return { catalog, jobs }
}
