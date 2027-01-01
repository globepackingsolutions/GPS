import { NextResponse } from "next/server";
import { findSimilarProductsByImageId } from "@/lib/image-search/similarity";
import { checkRateLimit, getClientKey } from "@/lib/image-search/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const clientKey = getClientKey(request);
    const rate = checkRateLimit({
      key: `similar:${clientKey}`,
      limit: 40,
      windowMs: 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many similarity search requests. Please try again shortly.",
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

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const imageId = typeof body?.imageId === "string" ? body.imageId.trim() : "";
    const categoryId =
      typeof body?.categoryId === "string" && body.categoryId.trim()
        ? body.categoryId.trim()
        : null;
    const limit = body?.limit;

    if (!imageId) {
      return NextResponse.json(
        { error: "Missing required field: imageId.", code: "MISSING_IMAGE_ID" },
        { status: 400 }
      );
    }

    const payload = await findSimilarProductsByImageId({
      imageId,
      categoryId,
      limit,
    });

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    const statusCode = err?.statusCode || (err?.code === "MISSING_MONGODB_URI" ? 503 : 500);
    const code = err?.code || "SIMILARITY_SEARCH_ERROR";

    if (statusCode >= 500) {
      console.error("[api/image-search/similar]", err?.message || err);
    }

    return NextResponse.json(
      {
        error:
          statusCode >= 500 && err?.code !== "VECTOR_SEARCH_UNAVAILABLE" && err?.code !== "MISSING_MONGODB_URI"
            ? "Unable to complete visual similarity search right now."
            : err?.message || "Visual similarity search failed.",
        code,
      },
      { status: statusCode }
    );
  }
}
