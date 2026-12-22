import { auth } from "@/lib/auth";
import { transcribe } from "ai";
import { transcriptionModel } from "@/lib/ai";

export async function POST(req: Request) {
    const session = await auth();

    if (!session?.user?.id) {
        return new Response(null, { status: 401 });
    }

    // Two inputs: an uploaded file (multipart "audio") or a direct link to an
    // audio/video file (JSON { url }). For links Groq downloads the file itself,
    // so this server never fetches arbitrary URLs.
    let audio: Uint8Array | URL;

    if (req.headers.get("content-type")?.includes("application/json")) {
        const body = await req.json().catch(() => null);
        const raw = typeof body?.url === "string" ? body.url.trim() : "";
        let url: URL | null = null;
        try {
            url = new URL(raw);
        } catch {}
        if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
            return Response.json({ error: "Enter a valid http(s) link to an audio or video file" }, { status: 400 });
        }
        audio = url;
    } else {
        const formData = await req.formData();
        const file = formData.get("audio");

        if (!(file instanceof File)) {
            return Response.json({ error: "No audio file provided" }, { status: 400 });
        }
        audio = new Uint8Array(await file.arrayBuffer());
    }

    try {
        const { text } = await transcribe({
            model: transcriptionModel,
            audio,
            providerOptions: { groq: { language: "en" } },
            abortSignal: req.signal,
        });

        return Response.json({ transcript: text });
    } catch (err) {
        console.error("[/api/transcribe] transcription failed:", err);
        const message =
            audio instanceof URL
                ? "Couldn't transcribe that link. Use a direct, public link to an audio or video file (e.g. .mp3, .mp4, .wav)."
                : err instanceof Error
                  ? err.message
                  : "Transcription failed";
        return Response.json({ error: message }, { status: 500 });
    }
}