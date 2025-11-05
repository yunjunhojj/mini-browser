import path from "path";
import { fileURLToPath } from "url";
import { fetchHTML } from "../../core/net/fetcher.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const url = process.argv[2];
  if (!url) {
    console.error("Usage: ts-node index.ts <URL>");
    process.exit(1);
  }

  const savePath = path.resolve(__dirname, "../../../fixtures/sample.html");
  await fetchHTML(url, savePath);
}

main();
