import fs from "fs";
import path from "path";
import { parseHTML } from "../../core/html/parser.js";
import { parseCSS } from "../../core/css/lexer.js";
import { applyStyles } from "../../core/css/parser.js";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const filePath = path.resolve(__dirname, "../../../fixtures/sample.html");
  const html = fs.readFileSync(filePath, "utf8");
  const dom = parseHTML(html);

  // <style> 태그 추출
  const styleText = extractStyle(dom);
  const cssRules = parseCSS(styleText);
  applyStyles(dom, cssRules);

  console.log(JSON.stringify(dom, null, 2));
}

function extractStyle(dom: any): string {
  let css = "";
  const stack = [dom];
  while (stack.length) {
    const node = stack.pop();
    if (
      node.type === "element" &&
      node.name === "style" &&
      node.children?.[0]?.text
    ) {
      css += node.children[0].text;
    }
    if (node.children) stack.push(...node.children);
  }
  return css;
}

main();
