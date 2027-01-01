import { NextResponse } from "next/server";
import sharp from "sharp";
import { validateImageUpload } from "@/lib/storage/image-storage";
import { generateImageEmbedding } from "@/lib/ai/image-embedding";
import { findSimilarProductsByVector } from "@/lib/image-search/similarity";
import { checkRateLimit, getClientKey } from "@/lib/image-search/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const clientKey = getClientKey(request);
    const rate = checkRateLimit({
      key: `upload-search:${clientKey}`,
      limit: 15,
      windowMs: 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many image searches. Please wait a moment and try again.",
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))
            ),
          },
        }
      );
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Expected multipart/form-data upload.", code: "INVALID_FORM" },
        { status: 400 }
      );
    }

    const file = formData.get("image");
    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "Please select or capture an image first.", code: "MISSING_IMAGE" },
        { status: 400 }
      );
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "";
    validateImageUpload({ buffer: rawBuffer, mimeType });

    // Decode, auto-orient (EXIF), strip metadata, and resize safely
    let normalizedBuffer;
    try {
      normalizedBuffer = await sharp(rawBuffer)
        .rotate()
        .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
    } catch {
      return NextResponse.json(
        {
          error: "The uploaded file could not be read as a valid image.",
          code: "CORRUPT_IMAGE",
        },
        { status: 400 }
      );
    }

    const limitParam = formData.get("limit");
    const limit = limitParam ? Number(limitParam) : 20;

    // Generate image-only visual embedding (no text prompt, photo is not persisted)
    const embeddingResult = await generateImageEmbedding({
      buffer: normalizedBuffer,
      mimeType: "image/png",
    });

    const searchResult = await findSimilarProductsByVector({
      queryVector: embeddingResult.vector,
      limit,
      model: embeddingResult.model,
      dimensions: embeddingResult.dimensions,
    });

    return NextResponse.json(searchResult, { status: 200 });
  } catch (err) {
    const statusCode =
      err?.statusCode ||
      (err?.code === "MISSING_GEMINI_API_KEY" || err?.code === "MISSING_MONGODB_URI"
        ? 503
        : 500);
    const code = err?.code || "UPLOAD_SEARCH_ERROR";

    if (statusCode >= 500) {
      console.error("[api/image-search/upload]", err?.message || err);
    }

    return NextResponse.json(
      {
        error:
          statusCode >= 500 &&
          code !== "MISSING_GEMINI_API_KEY" &&
          code !== "MISSING_MONGODB_URI"
            ? "Unable to search by uploaded image right now."
            : err?.message || "Image search failed.",
        code,
      },
      { status: statusCode }
    );
  }
}
