import "server-only"
import { database } from "./database"

type Report = {
  title: string
  markdown: string
  queries: string[]
  sources: { title: string; url: string }[]
}
const pending = () => Response.json({ status: "running" }, { status: 202 })
export async function withAnalysisCache(
  key: string,
  scope: object,
  refresh: boolean,
  generate: () => Promise<Report>
) {
  const db = database()
  const table = () => db.from("analyses")
  const { data: row } = await table()
    .select("report,generated_at,locked_until")
    .eq("cache_key", key)
    .maybeSingle()
    .throwOnError()
  const now = Date.now()
  const cached = (stale = false) =>
    Response.json({
      ...row!.report,
      generatedAt: row!.generated_at,
      cached: true,
      stale,
    })
  if (!refresh && row?.report && now - Date.parse(row.generated_at) < 86400000)
    return cached()
  // Use a conditional write across Vercel instances. A crashed process releases
  // the lease automatically after the function's maximum execution time.
  if (row?.locked_until && Date.parse(row.locked_until) > now) return pending()
  const lock = new Date(now + 65000).toISOString()
  const claim = { cache_key: key, scope, locked_until: lock }
  if (!row) {
    const { error } = await table().insert(claim)
    if (error?.code === "23505") return pending()
    if (error) throw error
  } else {
    let update = table().update(claim).eq("cache_key", key)
    update = row.locked_until
      ? update.eq("locked_until", row.locked_until)
      : update.is("locked_until", null)
    update = row.generated_at
      ? update.eq("generated_at", row.generated_at)
      : update.is("generated_at", null)
    const { data } = await update.select("cache_key").throwOnError()
    if (!data.length) return pending()
  }
  const finish = (values: object) =>
    table()
      .update({ ...values, locked_until: null })
      .eq("cache_key", key)
      .eq("locked_until", lock)
  try {
    const report = await generate()
    const generatedAt = new Date().toISOString()
    await finish({ report, generated_at: generatedAt })
      .select("cache_key")
      .single()
      .throwOnError()
    return Response.json({ ...report, generatedAt, cached: false })
  } catch (err) {
    await finish({})
    if (row?.report) return cached(true)
    throw err
  }
}
