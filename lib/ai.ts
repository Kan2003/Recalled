// lib/ai.ts
// Shared AI SDK provider + model, so every route uses one config.
import { createGroq } from "@ai-sdk/groq";

const groq = createGroq({
  apiKey: process.env.GROQ_ANALYZE_API_KEY!,
});

export const analysisModel = groq("openai/gpt-oss-120b");

// Speech-to-text uses its own Groq key (GROQ_API_KEY), separate from the one
// used for analysis/chat.
const groqTranscribe = createGroq({
  apiKey: process.env.GROQ_API_KEY!,
});

export const transcriptionModel = groqTranscribe.transcription("whisper-large-v3-turbo");
