// packages/cli/index.ts
import fs from "fs";
import path from "path";
import { parseHTML } from "../../core/html/parser.js";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const filePath = path.resolve(__dirname, "../../../fixtures/sample.html");
  const html = fs.readFileSync(filePath, "utf8");
  const dom = parseHTML(html);
  console.log(JSON.stringify(dom, null, 2));
}

main();
