import { GoogleGenAI } from "@google/genai";

export const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-2";
export const DEFAULT_EMBEDDING_DIMENSIONS = 768;

const SUPPORTED_MIN_DIM = 128;
const SUPPORTED_MAX_DIM = 3072;

let cachedClient = null;
let cachedKey = null;

export function getEmbeddingConfig() {
  const model = process.env.GEMINI_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL;
  const rawDim = Number(
    process.env.GEMINI_EMBEDDING_DIMENSIONS || DEFAULT_EMBEDDING_DIMENSIONS
  );
  const dimensions = Number.isInteger(rawDim)
    ? Math.min(SUPPORTED_MAX_DIM, Math.max(SUPPORTED_MIN_DIM, rawDim))
    : DEFAULT_EMBEDDING_DIMENSIONS;

  return { model, dimensions };
}

function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error(
      "GEMINI_API_KEY environment variable is not configured."
    );
    error.code = "MISSING_GEMINI_API_KEY";
    throw error;
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }

  return cachedClient;
}

function isRetryableError(err) {
  const status = err?.status || err?.statusCode || err?.code;
  if (status === 429 || status === 500 || status === 503 || status === 504) {
    return true;
  }
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg.includes("rate limit") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("timeout") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("econnreset")
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractEmbeddingVector(response) {
  if (Array.isArray(response?.embeddings) && response.embeddings[0]?.values) {
    return response.embeddings[0].values;
  }
  if (Array.isArray(response?.embedding?.values)) {
    return response.embedding.values;
  }
  return null;
}

/**
 * Generates an image-only multimodal embedding using Gemini Embedding 2.
 * No text prompt is sent so similarity reflects pure visual appearance
 * (shape, silhouette, proportions, neck/shoulder, closure, glass colour).
 */
export async function generateImageEmbedding({
  buffer,
  mimeType,
  maxRetries = 3,
}) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Cannot generate embedding from an empty image buffer.");
  }

  const client = getGenAIClient();
  const { model, dimensions } = getEmbeddingConfig();
  const base64Data = buffer.toString("base64");

  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await client.models.embedContent({
        model,
        contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
        ],
        config: {
          outputDimensionality: dimensions,
        },
      });

      const values = extractEmbeddingVector(response);
      if (!Array.isArray(values) || values.length === 0) {
        throw new Error(
          `Embedding provider returned an empty vector for model "${model}".`
        );
      }

      if (values.length !== dimensions) {
        throw new Error(
          `Embedding dimension mismatch: expected ${dimensions}, received ${values.length}.`
        );
      }

      for (let i = 0; i < values.length; i += 1) {
        if (typeof values[i] !== "number" || !Number.isFinite(values[i])) {
          throw new Error("Embedding vector contains non-finite numeric values.");
        }
      }

      return {
        vector: values,
        model,
        dimensions: values.length,
      };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const backoffMs = Math.min(8000, 1000 * 2 ** (attempt - 1));
        await sleep(backoffMs);
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error("Failed to generate image embedding.");
}
