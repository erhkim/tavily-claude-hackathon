import "server-only"
import { createClient } from "@supabase/supabase-js"

export function database() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw Error("Missing Supabase settings")
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
