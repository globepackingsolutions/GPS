import { disconnectFromDatabase } from "../lib/mongodb.js";
import { indexCatalogueBatch } from "../lib/image-search/indexer.js";

function parseArgs(argv) {
  const args = {
    limit: 0,
    concurrency: 2,
    delayMs: 250,
    retryFailed: false,
    force: false,
    dryRun: false,
  };

  for (const token of argv) {
    if (token === "--retry-failed") args.retryFailed = true;
    else if (token === "--force") args.force = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token.startsWith("--limit=")) {
      args.limit = Math.max(0, Number(token.split("=")[1]) || 0);
    } else if (token.startsWith("--concurrency=")) {
      args.concurrency = Math.max(1, Number(token.split("=")[1]) || 2);
    } else if (token.startsWith("--delay=")) {
      args.delayMs = Math.max(0, Number(token.split("=")[1]) || 0);
    }
  }

  return args;
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  console.log("[index-product-images] Starting with options:", options);

  const summary = await indexCatalogueBatch({
    ...options,
    onProgress: ({ completed, total, outcome }) => {
      const label = outcome.status.toUpperCase();
      const extra = outcome.error ? ` (${outcome.error})` : "";
      console.log(`[${completed}/${total}] ${label} ${outcome.imageId}${extra}`);
    },
  });

  console.log("[index-product-images] Completed:", summary);
  await disconnectFromDatabase();
}

run().catch(async (err) => {
  console.error("[index-product-images] Fatal error:", err?.message || err);
  await disconnectFromDatabase();
  process.exit(1);
});
