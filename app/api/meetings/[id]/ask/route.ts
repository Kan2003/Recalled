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
        content: `You are an assistant answering questions about a meeting. Use only the transcript below to answer. If the answer isn't in the transcript, say so.\n\nTranscript:\n${meeting.transcript}`,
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
