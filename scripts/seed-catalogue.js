import { connectToDatabase, disconnectFromDatabase } from "../lib/mongodb.js";
import { Category } from "../models/Category.js";
import { Product } from "../models/Product.js";
import { categories, products } from "../lib/products.js";

function toSlug(value) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function run() {
  console.log("[seed-catalogue] Connecting to MongoDB...");
  await connectToDatabase();

  const categoryIdByName = new Map();

  for (let i = 0; i < categories.length; i += 1) {
    const name = categories[i];
    const slug = toSlug(name);

    const doc = await Category.findOneAndUpdate(
      { slug },
      {
        $set: {
          name,
          slug,
          type: "main",
          parentId: null,
          sortOrder: i,
          active: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    categoryIdByName.set(name, doc._id);
  }

  console.log(`[seed-catalogue] Upserted ${categoryIdByName.size} categories.`);

  let upsertedProducts = 0;
  for (const item of products) {
    const categoryId = categoryIdByName.get(item.category);
    const storageKey = item.image.replace(/^\/+/, "");
    const imageId = `${item.id.toLowerCase()}:primary`;

    await Product.findOneAndUpdate(
      { code: item.id.toLowerCase() },
      {
        $set: {
          code: item.id.toLowerCase(),
          name: item.name,
          categoryId,
          categoryName: item.category,
          capacity: item.capacity,
          material: "Glass",
          description: item.description,
          active: true,
          images: [
            {
              imageId,
              storageType: "local",
              storageKey,
              url: item.image,
              mimeType: "image/png",
              imagePosition: item.imagePosition || null,
              alt: item.name,
              isPrimary: true,
            },
          ],
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    upsertedProducts += 1;
  }

  console.log(`[seed-catalogue] Upserted ${upsertedProducts} products.`);
  await disconnectFromDatabase();
}

run().catch(async (err) => {
  console.error("[seed-catalogue] Failed:", err?.message || err);
  await disconnectFromDatabase();
  process.exit(1);
});
