import type { Node } from "../html/parser.js";
import type { CSSRule } from "../css/lexer.js";

export type ComputedStyle = Record<string, string>;

export function applyStyles(dom: Node, cssRules: CSSRule[]) {
  if (!dom.children) return;

  for (const child of dom.children) {
    if (child.type === "element") {
      child.attrs = child.attrs ?? {};
      const matched = matchRules(child, cssRules);
      (child as Node & { computedStyle: ComputedStyle })["computedStyle"] =
        mergeStyles(matched);
      applyStyles(child, cssRules); // recursive
    }
  }
}

function matchRules(node: Node, cssRules: CSSRule[]): CSSRule[] {
  const matched: CSSRule[] = [];
  for (const rule of cssRules) {
    for (const sel of rule.selectors) {
      if (matchesSelector(node, sel)) matched.push(rule);
    }
  }
  return matched;
}

function matchesSelector(node: Node, selector: string): boolean {
  selector = selector.trim();

  if (selector.startsWith("#")) {
    return node.attrs?.id === selector.slice(1);
  } else if (selector.startsWith(".")) {
    const cls = node.attrs?.class?.split(" ") ?? [];
    return cls.includes(selector.slice(1));
  } else {
    return node.name === selector;
  }
}

function mergeStyles(rules: CSSRule[]): ComputedStyle {
  const style: ComputedStyle = {};
  for (const rule of rules) {
    Object.assign(style, rule.declarations);
  }
  return style;
}
