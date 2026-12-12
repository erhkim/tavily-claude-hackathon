import type spaces from "@/data/properties.json"
export type Space = Omit<(typeof spaces)[number], "size" | "photoSource"> & {
  size: number | null
  photoSource?: string
  discoveredAt?: string
}
export type Report = {
  tenants?: Space["tenants"]
  summary: string
  findings: { claim: string; url: string }[]
  question: string
}
export type Job = { status: string; report?: Report; error?: string }
