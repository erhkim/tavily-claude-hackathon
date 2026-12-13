# Storefront Detective

Storefront Detective helps you check a storefront's history before you sign a lease in Seattle's Capitol Hill neighborhood.

[Open the report for 916 E John St](https://tavily-claude-hackathon.vercel.app/#case=john). The listing advertises a remodeled restaurant. In April 2026, [Capitol Hill Seattle reported the demolition](https://www.capitolhillseattle.com/2026/04/after-break-ins-and-fires-the-old-queen-sheba-house-across-from-capitol-hill-station-is-being-torn-down).

## Check a storefront

1. Select **Analyze area** and draw a box on the map. Tavily searches lease ads. The app checks addresses against Seattle's records and saves matches in Supabase.
2. Open a listing. Select **History** to see past tenants.
3. Select **Analysis** to read Claude's summary of reported closures and unanswered questions. Check the citations under **Sources**.

Confirm availability with the broker.

## Run locally

Run these steps from the repository root with Node.js 22.12 or later.

1. Run `npm ci`.
2. Set `TAVILY_API_KEY`, `ANTHROPIC_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SECRET_KEY` in `apps/web/.env.local`. Keep the keys on the server.
3. Apply the SQL files in [supabase/migrations](supabase/migrations) to your Supabase project in filename order.
4. Run `node --env-file=apps/web/.env.local apps/web/scripts/seed.mjs` to load the sample listings.
5. Run `npm run dev`. Open [Storefront Detective on localhost](http://localhost:3000).
