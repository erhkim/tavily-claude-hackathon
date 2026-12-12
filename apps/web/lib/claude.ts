import "server-only"
import Anthropic from "@anthropic-ai/sdk"

// Model used by every Claude call in the app (AI SDK and Anthropic SDK).
export const CLAUDE_MODEL = "claude-haiku-5-5"

// Direct Anthropic SDK client, for Claude-specific features the AI SDK
// doesn't expose. Resolves ANTHROPIC_API_KEY or an `ant auth login` profile.
export const anthropicClient = new Anthropic()
