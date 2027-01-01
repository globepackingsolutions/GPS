import { NextResponse } from "next/server";
import { readImageFromGridFS } from "@/lib/storage/image-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request, context) {
  try {
    const params = await context.params;
    const id = params?.id;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { error: "Image ID is required." },
        { status: 400 }
      );
    }

    const { buffer, mimeType } = await readImageFromGridFS(id);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const statusCode = err?.statusCode || 500;
    if (statusCode >= 500) {
      console.error("[api/images/[id]]", err?.message || err);
    }
    return NextResponse.json(
      { error: statusCode === 404 ? "Image not found." : err?.message || "Failed to load image." },
      { status: statusCode }
    );
  }
}
