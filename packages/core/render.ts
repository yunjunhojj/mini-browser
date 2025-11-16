// packages/core/render.ts
import { parseHTML, type Node } from "./html/parser.js";
import { parseCSS } from "./css/lexer.js";
import { applyStyles } from "./style/resolver.js";
import { layout } from "./layout/engine.js";
import { paint } from "./paint/painter.js";
import { loadHTML, loadCSS } from "./utils/loadResources.js";
import type { DOMNode, ComputedStyle } from "./layout/types.js";

export async function renderPage({
  htmlUrl,
  cssUrl,
  ctx,
  viewport,
  pixelRatio = 1,
}: {
  htmlUrl: string;
  cssUrl: string;
  ctx: CanvasRenderingContext2D;
  viewport: { w: number; h: number };
  pixelRatio?: number;
}): Promise<void> {
  const [htmlText, cssText] = await Promise.all([
    loadHTML(htmlUrl),
    loadCSS(cssUrl),
  ]);
  const dom = parseHTML(htmlText);
  const cssRules = parseCSS(cssText);
  console.log("📋 Parsed CSS rules:", cssRules.length, "rules");
  cssRules.forEach((rule, i) => {
    console.log(`  Rule ${i + 1}:`, rule.selectors, "->", rule.declarations);
  });
  applyStyles(dom, cssRules);

  // 스타일 적용 확인을 위한 디버깅
  function logNodeStyles(node: any, depth = 0) {
    const indent = "  ".repeat(depth);
    if (node.type === "element") {
      console.log(
        `${indent}${node.name}${node.attrs?.id ? `#${node.attrs.id}` : ""}${
          node.attrs?.class ? `.${node.attrs.class}` : ""
        }:`,
        node.computedStyle || {}
      );
      if (node.children) {
        for (const child of node.children) {
          logNodeStyles(child, depth + 1);
        }
      }
    }
  }
  console.log("🎨 Applied styles:");
  logNodeStyles(dom);

  // Node를 DOMNode로 변환 (computedStyle 포함)
  const domNode = convertToDOMNode(dom);
  const layoutTree = layout(domNode, viewport, ctx);
  paint(layoutTree, { ctx, pixelRatio });
}

// Node를 DOMNode로 변환 (computedStyle 포함)
function convertToDOMNode(
  node: Node & { computedStyle?: Record<string, string> }
): DOMNode {
  const computedStyle = node.computedStyle
    ? convertComputedStyle(node.computedStyle)
    : undefined;

  const result: DOMNode = {
    type: node.type,
    ...(node.name && { name: node.name }),
    ...(node.attrs && { attrs: node.attrs }),
    ...(node.children && {
      children: node.children.map((c) =>
        convertToDOMNode(c as Node & { computedStyle?: Record<string, string> })
      ),
    }),
    ...(node.text && { text: node.text }),
    ...(computedStyle && { computedStyle }),
  };
  return result;
}

// Record<string, string>을 ComputedStyle로 변환
function convertComputedStyle(style: Record<string, string>): ComputedStyle {
  // 모든 속성을 ComputedStyle 타입으로 변환
  // 타입 캐스팅은 타입 체크를 우회하지만, 런타임에서는 모든 속성이 유지됨
  const result: any = {};
  for (const [key, value] of Object.entries(style)) {
    result[key] = value;
  }
  return result as ComputedStyle;
}
