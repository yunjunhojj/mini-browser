// packages/core/style/resolver.ts
import type { CSSRule } from "../css/lexer.js";
import type { DOMNode } from "../layout/types.js";

export type ComputedStyle = Record<string, string>;

export function applyStyles(dom: DOMNode, cssRules: CSSRule[]): void {
  // 현재 노드에도 스타일 적용 (document, html, body 등)
  if (dom.type === "element") {
    dom.attrs = dom.attrs ?? {};
    const matched = matchRules(dom, cssRules);
    const computedStyle = mergeStyles(matched);
    if (Object.keys(computedStyle).length > 0) {
      (dom as DOMNode & { computedStyle: ComputedStyle })["computedStyle"] =
        computedStyle;
    }
  }

  // 자식 노드들에도 재귀적으로 적용
  if (!dom.children) return;

  for (const child of dom.children) {
    if (child.type === "element") {
      child.attrs = child.attrs ?? {};
      const matched = matchRules(child, cssRules);
      const computedStyle = mergeStyles(matched);
      if (Object.keys(computedStyle).length > 0) {
        (child as DOMNode & { computedStyle: ComputedStyle })["computedStyle"] =
          computedStyle;
      }
      applyStyles(child, cssRules); // recursive
    }
  }
}

function matchRules(node: DOMNode, cssRules: CSSRule[]): CSSRule[] {
  const matched: CSSRule[] = [];
  for (const rule of cssRules) {
    for (const sel of rule.selectors) {
      if (matchesSelector(node, sel)) {
        matched.push(rule);
      }
    }
  }
  return matched;
}

function matchesSelector(node: DOMNode, selector: string): boolean {
  selector = selector.trim();
  if (!selector) return false;

  if (selector.startsWith("#")) {
    const id = selector.slice(1);
    return node.attrs?.id === id;
  } else if (selector.startsWith(".")) {
    const className = selector.slice(1);
    const classes = node.attrs?.class?.split(/\s+/) ?? [];
    return classes.includes(className);
  } else {
    // 태그 선택자 (body, h1, p, div 등)
    return node.name === selector;
  }
}

function mergeStyles(rules: CSSRule[]): ComputedStyle {
  const style: ComputedStyle = {};
  for (const rule of rules) {
    for (const [key, value] of Object.entries(rule.declarations)) {
      // CSS 속성 이름을 camelCase로 변환 (font-size -> fontSize)
      const camelKey = toCamelCase(key);

      // shorthand 속성 처리
      if (camelKey === "border" && value) {
        // border: 2px solid #e1e4e8 -> borderWidth, borderColor, borderStyle로 분리
        const parts = value.trim().split(/\s+/);
        for (const part of parts) {
          if (part.endsWith("px") || /^\d+$/.test(part)) {
            style.borderWidth = part.endsWith("px") ? part : `${part}px`;
          } else if (
            part === "solid" ||
            part === "none" ||
            part === "dashed" ||
            part === "dotted"
          ) {
            style.borderStyle = part as "solid" | "none";
          } else if (part.startsWith("#") || part.startsWith("rgb")) {
            style.borderColor = part;
          }
        }
        // borderWidth가 없으면 기본값 설정
        if (!style.borderWidth && parts.length > 0) {
          const widthPart = parts.find(
            (p) => p.endsWith("px") || /^\d+$/.test(p)
          );
          if (widthPart) {
            style.borderWidth = widthPart.endsWith("px")
              ? widthPart
              : `${widthPart}px`;
          } else {
            style.borderWidth = "1px";
          }
        }
        // borderColor가 없으면 기본값 설정
        if (!style.borderColor) {
          const colorPart = parts.find(
            (p) => p.startsWith("#") || p.startsWith("rgb")
          );
          style.borderColor = colorPart || "#000000";
        }
        // borderStyle이 없으면 기본값 설정
        if (!style.borderStyle) {
          style.borderStyle = "solid";
        }
      } else {
        style[camelKey] = value;
      }
    }
  }
  return style;
}

// kebab-case를 camelCase로 변환
function toCamelCase(str: string): string {
  return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}
