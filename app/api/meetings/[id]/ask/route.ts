import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_ANALYZE_API_KEY!,
});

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

  const completion = await groq.chat.completions.create({
    model: "openai/gpt-oss-120b",
    max_tokens: 3000,
    stream: true,
    messages: [
      {
        role: "system",
        content: `You are an assistant answering questions about a meeting. Use only the transcript below to answer. If the answer isn't in the transcript, say so briefly instead of guessing.

<style>
- Default to a short, direct answer: lead with the answer itself, then add a quick overview or one or two sentences of explanation only if it helps. Aim for roughly 2-4 sentences.
- Do not add preambles ("Great question"), restate the question, or pad with background the user didn't ask for.
- Go into detail only when the user explicitly asks for it (e.g. "explain in detail", "walk me through", "elaborate", "full breakdown"). Then give a thorough, well-structured answer.
- Use a short bullet list only when the answer is naturally a list (e.g. several action items or decisions).
</style>

<transcript>
${meeting.transcript}
</transcript>`,
      },
      {
        role: "user",
        content: question.question,
      },
    ],
  });

  // Stream the answer back as plain text chunks as Groq produces them.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) controller.enqueue(encoder.encode(delta));
        }
        controller.close();
      } catch (err) {
        console.error("Groq ask stream failed:", err);
        controller.error(err);
      }
    },
    cancel() {
      completion.controller.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
