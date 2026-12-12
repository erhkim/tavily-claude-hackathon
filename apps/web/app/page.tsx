import Explorer from "@/components/explorer"
import { loadCatalog } from "@/lib/catalog"

export const dynamic = "force-dynamic"

export default async function Page() {
  const { catalog, jobs } = await loadCatalog()
  return <Explorer spaces={catalog} initial={jobs} />
}
