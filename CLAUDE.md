@AGENTS.md

## Project notes

- Next.js app in `apps/web`; shared UI in `packages/ui`. Commands from the repo root: `npm run dev | lint | typecheck | build`.
- Deploys: push to `main` = production on Vercel; other branches get previews. Never run `vercel --prod` from `apps/web` (project root dir is already `apps/web`).
- AI: use the AI SDK (`ai` + `@ai-sdk/anthropic`) for streaming, tools and chat UIs (see `app/api/chat/route.ts`). Use the Anthropic SDK (`anthropicClient` in `lib/claude.ts`) only for Claude-specific features the AI SDK doesn't expose. The model is set once in `CLAUDE_MODEL` in `lib/claude.ts`.
- Secrets (`ANTHROPIC_API_KEY`, `TAVILY_API_KEY`) live in `apps/web/.env.local` and Vercel env vars, never in code or client components.
