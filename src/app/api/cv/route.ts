import { checkAccess } from "@/lib/access";

export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;

// Reads the text out of an uploaded CV (PDF or Word). The file itself is not stored.
export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "No file received." }, { status: 400 });
    if (file.size > MAX_BYTES) return Response.json({ error: "That file is over 5 MB. Please try a smaller one." }, { status: 400 });
    const name = file.name.toLowerCase();
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text = "";
    if (name.endsWith(".pdf") || file.type === "application/pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const result = await extractText(pdf, { mergePages: true });
      text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
    } else if (name.endsWith(".docx")) {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      text = result.value;
    } else {
      return Response.json({ error: "Please upload a PDF or a Word (.docx) file." }, { status: 400 });
    }
    text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (text.length < 50)
      return Response.json(
        { error: "I couldn't read any text in that file. If it's a scanned image, try a Word version instead, or just tell me about yourself in the chat." },
        { status: 422 },
      );
    return Response.json({ text: text.slice(0, 20000), chars: text.length });
  } catch (e) {
    console.error("cv read failed", e);
    return Response.json({ error: "Sorry, I couldn't read that file. You can tell me about yourself in the chat instead." }, { status: 500 });
  }
}
