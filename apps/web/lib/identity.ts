import properties from "@/data/properties.json"

export const brandName = "Storefront Detective"
export const description =
  "Investigate Capitol Hill storefronts before you sign a lease. Trace past tenants, check why they left, and spot conflicts in today's listings."

// Preserve case numbers across map filters and saved views.
const cases = new Map(
  properties.map((p, index) => [p.id, String(index + 1).padStart(2, "0")])
)
export const caseNumber = (id: string) =>
  cases.get(id) ?? id.slice(-4).toUpperCase()
