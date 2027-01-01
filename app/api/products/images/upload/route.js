import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { connectToDatabase } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import {
  saveImageToGridFS,
  validateImageUpload,
} from "@/lib/storage/image-storage";
import { scheduleProductImageIndexing } from "@/lib/image-search/indexer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorizedAdmin(request) {
  const configuredKey = process.env.ADMIN_API_KEY;
  if (!configuredKey) return false;
  const providedKey = request.headers.get("x-admin-api-key") || "";
  if (providedKey.length !== configuredKey.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(providedKey),
    Buffer.from(configuredKey)
  );
}

export async function POST(request) {
  try {
    if (!process.env.ADMIN_API_KEY) {
      return NextResponse.json(
        { error: "ADMIN_API_KEY is not configured on the server." },
        { status: 503 }
      );
    }

    if (!isAuthorizedAdmin(request)) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const formData = await request.formData();
    const productCode = String(formData.get("productCode") || "")
      .trim()
      .toLowerCase();
    const file = formData.get("image");
    const isPrimary = String(formData.get("isPrimary") || "false") === "true";
    const alt = String(formData.get("alt") || "").trim().slice(0, 200);

    if (!productCode) {
      return NextResponse.json(
        { error: "productCode is required." },
        { status: 400 }
      );
    }

    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "Image file field ('image') is required." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "";
    validateImageUpload({ buffer, mimeType });

    await connectToDatabase();
    const product = await Product.findOne({ code: productCode });
    if (!product) {
      return NextResponse.json(
        { error: `Product "${productCode}" not found.` },
        { status: 404 }
      );
    }

    const stored = await saveImageToGridFS({
      buffer,
      filename: file.name || `${productCode}.png`,
      mimeType,
      metadata: {
        productCode,
        productId: product._id.toString(),
      },
    });

    const imageId = isPrimary
      ? `${productCode}:primary`
      : `${productCode}:${stored.storageKey}`;

    const imageEntry = {
      imageId,
      storageType: stored.storageType,
      storageKey: stored.storageKey,
      url: stored.url,
      mimeType: stored.mimeType,
      imagePosition: null,
      alt: alt || product.name,
      isPrimary,
    };

    if (isPrimary) {
      product.images = product.images.map((img) => ({
        ...img.toObject?.() ?? img,
        isPrimary: false,
      }));
      const existingIdx = product.images.findIndex((i) => i.imageId === imageId);
      if (existingIdx >= 0) {
        product.images[existingIdx] = imageEntry;
      } else {
        product.images.unshift(imageEntry);
      }
    } else {
      product.images.push(imageEntry);
    }

    await product.save();

    // Non-blocking background indexing so uploads stay fast
    scheduleProductImageIndexing({
      product: product.toObject(),
      image: imageEntry,
    });

    return NextResponse.json(
      {
        message: "Image uploaded to GridFS. Visual embedding indexing queued.",
        image: imageEntry,
      },
      { status: 201 }
    );
  } catch (err) {
    const statusCode = err?.statusCode || 500;
    if (statusCode >= 500) {
      console.error("[api/products/images/upload]", err?.message || err);
    }
    return NextResponse.json(
      { error: err?.message || "Image upload failed." },
      { status: statusCode }
    );
  }
}
