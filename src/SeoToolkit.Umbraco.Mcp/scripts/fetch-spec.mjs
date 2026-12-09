// Refreshes the committed SeoToolkit OpenAPI snapshot from a running Umbraco site.
// Usage: npm run spec:fetch   (reads UMBRACO_BASE_URL from .env)
import { writeFile } from "node:fs/promises";
import { config } from "dotenv";

config({ quiet: true });

const baseUrl = (process.env.UMBRACO_BASE_URL ?? "").replace(/\/$/, "");
if (!baseUrl) {
  console.error("UMBRACO_BASE_URL is not set (see .env.example).");
  process.exit(1);
}

const url = `${baseUrl}/umbraco/openapi/seoToolkit.json`;
const response = await fetch(url);
if (!response.ok) {
  console.error(`GET ${url} failed: ${response.status} ${response.statusText}`);
  process.exit(1);
}

const spec = await response.json();
await writeFile(
  new URL("../src/umbraco-api/api/seoToolkit.openapi.json", import.meta.url),
  JSON.stringify(spec, null, 2) + "\n",
);
console.log(`Saved ${Object.keys(spec.paths ?? {}).length} paths from ${url}`);
