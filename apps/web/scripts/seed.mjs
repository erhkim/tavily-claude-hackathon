import process from "node:process"
import { createClient } from "@supabase/supabase-js"
import properties from "../data/properties.json" with { type: "json" }
const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
)
await db
  .from("properties")
  .upsert(
    properties.map(({ id, address, tenants, ...listing }) => ({
      id,
      address,
      listing: { ...listing, tenant_count: tenants.length },
    }))
  )
  .throwOnError()
await db
  .from("tenants")
  .upsert(
    properties.flatMap((p) =>
      p.tenants.map(({ name, ...record }) => ({
        name,
        property_id: p.id,
        record,
      }))
    )
  )
  .throwOnError()
const { data } = await db
  .from("properties")
  .select("id, tenants(name)")
  .throwOnError()
console.log(
  data.length,
  "properties",
  data.flatMap((p) => p.tenants).length,
  "tenants"
)
