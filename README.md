# Globe Packing Solutions

Next.js glass bottle and jar catalogue website with **AI-powered image-to-image visual similarity search** using **Gemini Embedding 2** (`gemini-embedding-2`) and **MongoDB**.

---

## Prerequisites

- **Node.js** 22+ (required for native `--env-file=.env` script support)
- **npm** 10+
- **MongoDB**:
  - **Local MongoDB Community** (automatically uses exact cosine-similarity fallback in Node.js — great for local development and ~1,000 products)
  - **MongoDB Atlas** (recommended for production; uses native `$vectorSearch`)
- **Google Gemini API key** from Google AI Studio

---

## 1. Install Dependencies

```bash
npm install
```

---

## 2. Configure Environment Variables

Copy `.env.example` to `.env` (`.env` is gitignored — never commit real credentials):

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### Example `.env`

```env
# MongoDB connection
# Local example:
# MONGODB_URI=mongodb://127.0.0.1:27017/globe_packing_solutions
# MongoDB Atlas example (M0/M10+ required for $vectorSearch):
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/globe_packing_solutions?retryWrites=true&w=majority
MONGODB_DB_NAME=globe_packing_solutions
MONGODB_VECTOR_INDEX_NAME=product_image_embedding_index

# Google Gemini API (server-side only; never expose to the browser)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
# Supported MRL dimensions: 128-3072 (recommended: 768, 1536, or 3072)
GEMINI_EMBEDDING_DIMENSIONS=768

# Protects POST /api/products/images/upload (admin image uploads)
ADMIN_API_KEY=change_this_to_a_long_random_secret
```

---

## 3. (Atlas Only) Create the Vector Search Index

If you are using **MongoDB Atlas**, create a Vector Search index on the `product_image_embeddings` collection using `scripts/vector-search-index.json`:

- **Index name:** `product_image_embedding_index`
- **Vector path:** `embedding` (`numDimensions`: `768`, `similarity`: `cosine`)
- **Filter fields:** `active`, `status`, `categoryId`, `subcategoryId`, `productId`

If you change `GEMINI_EMBEDDING_DIMENSIONS`, update `numDimensions` in the index definition to match.

> On **local MongoDB Community**, you can skip this step. The search service automatically falls back to exact cosine similarity when `$vectorSearch` is unavailable.

---

## 4. Seed the Catalogue into MongoDB

Populate the 30 categories and 300 products from `lib/products.js` into MongoDB (safe/idempotent):

```bash
npm run seed:catalogue
```

---

## 5. Generate Image Embeddings

Preview how many product images need indexing (dry run):

```bash
npm run index:images -- --dry-run
```

Index all product images (resumable — skips images whose checksum, model, and dimensions already match):

```bash
npm run index:images -- --concurrency=2 --delay=250
```

> **Free-tier tip:** Gemini Embedding 2 free tier has a `100` requests/minute limit. If any images return `429`, re-run with `--retry-failed` to finish only the failed ones:
>
> ```bash
> npm run index:images -- --retry-failed --concurrency=2 --delay=400
> ```

Other useful flags:
- `--limit=20` — index only the first 20 unindexed images
- `--force` — regenerate embeddings even if already indexed

---

## 6. Run the App

Development:

```bash
npm run dev
```

Production build:

```bash
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) and visit [http://localhost:3000/products](http://localhost:3000/products).

---

## Using Visual Similarity Search

1. **From any product card**: Click the scan icon on a product image or the **Find similar** button to open `/products/similar?imageId=<imageId>`.
2. **From a camera or uploaded photo**: Click the **camera icon** inside the search bar on `/products` and choose **Take a photo** or **Upload image** (PNG, JPEG, or WebP, max 10 MB). User search photos are processed in memory and not stored.

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/image-search/similar` | Finds visually similar products for an indexed `{ imageId, categoryId?, limit? }` using saved embeddings. |
| `POST` | `/api/image-search/upload` | Accepts `multipart/form-data` (`image`) from camera/file upload and returns visually similar products without storing the uploaded photo. |
| `POST` | `/api/products/images/upload` | Admin upload endpoint (requires `x-admin-api-key` header matching `ADMIN_API_KEY`). Stores image in MongoDB GridFS and queues background indexing. |
| `GET` | `/api/images/[id]` | Streams GridFS-stored product images securely. |
