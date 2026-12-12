# shadcn/ui monorepo template

This is a Next.js monorepo template with shadcn/ui.

## Adding components

To add components to your app, run the following command at the root of your `web` app:

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

This will place the ui components in the `packages/ui/src/components` directory.

## Using components

To use the components in your app, import them from the `ui` package.

```tsx
import { Button } from "@workspace/ui/components/button";
```

## Tavily search

Set `TAVILY_API_KEY` in `apps/web/.env.local` and run `npm run dev` from the repository root. Keep this variable server-side.

```sh
curl http://localhost:3000/api/search \
  -H 'Content-Type: application/json' \
  -d '{"query":"Seattle City Council meeting calendar"}'
```

The endpoint accepts a trimmed query of 1–400 characters and returns up to five results with title, URL, content and score. Add access controls and rate limiting before public deployment because each successful search uses Tavily credits.
