import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { streamText } from "ai";
import { analysisModel } from "@/lib/ai";

export async function POST(req: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return new Response(null, { status: 401 });
  }

  const { question } = await req.json();

  const meeting = await prisma.meeting.findUnique({
    where: { id: question.meetingId },
    include: { actionItems: true },
  });

  if (!meeting || meeting.userId !== session.user.id) {
    return new Response(null, { status: 401 });
  }

  const result = streamText({
    model: analysisModel,
    maxOutputTokens: 3000,
    abortSignal: req.signal, // stop the model call if the client disconnects
    system: `You are an assistant answering questions about a meeting. Use only the transcript below to answer. If the answer isn't in the transcript, say so briefly instead of guessing.

<style>
- Default to a short, direct answer: lead with the answer itself, then add a quick overview or one or two sentences of explanation only if it helps. Aim for roughly 2-4 sentences.
- Do not add preambles ("Great question"), restate the question, or pad with background the user didn't ask for.
- Go into detail only when the user explicitly asks for it (e.g. "explain in detail", "walk me through", "elaborate", "full breakdown"). Then give a thorough, well-structured answer.
- Use a short bullet list only when the answer is naturally a list (e.g. several action items or decisions).
</style>

<transcript>
${meeting.transcript}
</transcript>`,
    prompt: question.question,
    onError: ({ error }) => console.error("Ask stream failed:", error),
  });

  // Plain-text stream, same wire format the AskAIPanel already reads.
  return result.toTextStreamResponse({
    headers: { "Cache-Control": "no-cache, no-transform" },
  });
}
