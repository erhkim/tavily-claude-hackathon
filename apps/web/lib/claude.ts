import "server-only"
import Anthropic from "@anthropic-ai/sdk"

// Resolves credentials from ANTHROPIC_API_KEY or an `ant auth login` profile.
export const anthropic = new Anthropic()

export const CLAUDE_MODEL = "claude-haiku-5-5"
