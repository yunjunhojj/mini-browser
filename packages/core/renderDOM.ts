// packages/core/renderDOM.ts
// Canvas 대신 실제 DOM 요소를 생성하는 렌더러
import { parseHTML, type Node } from "./html/parser.js";
import { parseCSS } from "./css/lexer.js";
import { loadHTML, loadCSS } from "./utils/loadResources.js";
import { JSInterpreter } from "./js/interpreter.js";
import { EventLoop } from "./js/eventLoop.js";
import type { DOMNode, ComputedStyle } from "./layout/types.js";
import { setNextNodeId, generateNodeId } from "./runtime/node_ids.js";

// CSS 속성을 DOM 스타일로 변환
function applyStylesToElement(element: HTMLElement, style?: ComputedStyle) {
  if (!style) return;

  const styleMap: Record<string, string> = {
    display: style.display || "",
    width: style.width || "",
    height: style.height || "",
    margin: style.margin || "",
    marginTop: style.marginTop || "",
    marginRight: style.marginRight || "",
    marginBottom: style.marginBottom || "",
    marginLeft: style.marginLeft || "",
    padding: style.padding || "",
    paddingTop: style.paddingTop || "",
    paddingRight: style.paddingRight || "",
    paddingBottom: style.paddingBottom || "",
    paddingLeft: style.paddingLeft || "",
    border: style.border || "",
    borderWidth: style.borderWidth || "",
    borderColor: style.borderColor || "",
    borderStyle: style.borderStyle || "",
    background: style.background || "",
    color: style.color || "",
    fontSize: style.fontSize || "",
    textAlign: style.textAlign || "",
  };

  Object.entries(styleMap).forEach(([key, value]) => {
    if (value) {
      element.style[key as any] = value;
    }
  });
}

// DOMNode를 실제 HTML 요소로 변환
function createRealDOM(node: DOMNode): HTMLElement | Text | null {
  if (node.type === "text") {
    return document.createTextNode(node.text || "");
  }

  if (node.type === "element") {
    // script 태그는 렌더링하지 않음
    if (node.name === "script") {
      return null;
    }

    const element = document.createElement(node.name || "div");

    // 속성 적용
    if (node.attrs) {
      Object.entries(node.attrs).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
    }

    // 스타일 적용
    applyStylesToElement(element, node.computedStyle);

    // 자식 노드 추가
    if (node.children) {
      node.children.forEach((child) => {
        const childElement = createRealDOM(child);
        if (childElement) {
          element.appendChild(childElement);
        }
      });
    }

    return element;
  }

  return null;
}

// CSS 규칙을 적용
function applyCSSRules(
  node: Node & { computedStyle?: Record<string, string> },
  cssRules: any[]
): void {
  if (node.type === "element") {
    const matched = matchRules(node, cssRules);
    if (matched.length > 0) {
      const computedStyle = mergeStyles(matched);
      if (Object.keys(computedStyle).length > 0) {
        node.computedStyle = computedStyle;
      }
    }
  }

  if (node.children) {
    for (const child of node.children) {
      applyCSSRules(child as any, cssRules);
    }
  }
}

function matchRules(node: Node, cssRules: any[]): any[] {
  const matched: any[] = [];
  for (const rule of cssRules) {
    for (const selector of rule.selectors) {
      if (matchesSelector(node, selector)) {
        matched.push(rule);
      }
    }
  }
  return matched;
}

function matchesSelector(node: Node, selector: string): boolean {
  selector = selector.trim();
  if (!selector) return false;

  if (selector.startsWith("#")) {
    return node.attrs?.id === selector.slice(1);
  } else if (selector.startsWith(".")) {
    const classes = node.attrs?.class?.split(/\s+/) ?? [];
    return classes.includes(selector.slice(1));
  } else {
    return node.name === selector;
  }
}

function mergeStyles(rules: any[]): Record<string, string> {
  const style: Record<string, string> = {};
  for (const rule of rules) {
    for (const [key, value] of Object.entries(rule.declarations)) {
      const camelKey = toCamelCase(key);
      style[camelKey] = String(value);
    }
  }
  return style;
}

function toCamelCase(str: string): string {
  return str.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

// DOMNode 변환
function convertToDOMNode(
  node: Node & { computedStyle?: Record<string, string>; __id?: number }
): DOMNode {
  if (!node.__id) {
    node.__id = generateNodeId();
  }

  const computedStyle = node.computedStyle
    ? (node.computedStyle as ComputedStyle)
    : undefined;

  const result: DOMNode = {
    type: node.type,
    ...(node.name && { name: node.name }),
    ...(node.attrs && { attrs: node.attrs }),
    ...(node.children && {
      children: node.children.map((c) => convertToDOMNode(c as any)),
    }),
    ...(node.text && { text: node.text }),
    ...(computedStyle && { computedStyle }),
    __id: node.__id,
  };

  return result;
}

// script 태그 추출
function extractScripts(dom: Node): string[] {
  const codes: string[] = [];
  const stack: Node[] = [dom];

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.type === "element" && node.name === "script" && node.children) {
      const scriptText = node.children
        .filter((child) => child.type === "text" && child.text)
        .map((child) => child.text)
        .join("\n");
      if (scriptText.trim()) {
        codes.push(scriptText);
      }
    }
    if (node.children) {
      stack.push(...node.children);
    }
  }
  return codes;
}

// DOM 바인딩 (실제 DOM API 사용)
function createSimpleDOMBindings(
  root: HTMLElement,
  domNode: DOMNode
): Record<string, any> {
  return {
    document: {
      createElement: (tag: string) => document.createElement(tag),
      createTextNode: (text: string) => document.createTextNode(text),
      appendChild: (node: any) => {
        root.appendChild(node);
      },
      querySelector: (selector: string) => root.querySelector(selector),
      querySelectorAll: (selector: string) => root.querySelectorAll(selector),
      getElementById: (id: string) => document.getElementById(id),
      addEventListener: (event: string, handler: Function) => {
        root.addEventListener(event, handler as EventListener);
      },
      removeEventListener: (event: string, handler: Function) => {
        root.removeEventListener(event, handler as EventListener);
      },
    },
    console: console,
    alert: (msg: any) => {
      const alertDiv = document.createElement("div");
      alertDiv.textContent = `Alert: ${String(msg)}`;
      alertDiv.style.cssText = `
        background: #ffeeba;
        border: 1px solid #ffc107;
        padding: 10px;
        color: #856404;
        margin: 10px 0;
      `;
      root.appendChild(alertDiv);
    },
    setTimeout: (fn: Function, ms: number) => setTimeout(fn, ms),
    setInterval: (fn: Function, ms: number) => setInterval(fn, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    clearInterval: (id: number) => clearInterval(id),
  };
}

export async function renderPageToDOM({
  htmlUrl,
  cssUrl,
  container,
}: {
  htmlUrl: string;
  cssUrl: string;
  container: HTMLElement;
}): Promise<void> {
  const [htmlText, cssText] = await Promise.all([
    loadHTML(htmlUrl),
    loadCSS(cssUrl),
  ]);

  const dom = parseHTML(htmlText);
  const cssRules = parseCSS(cssText);
  console.log("📋 Parsed CSS rules:", cssRules.length, "rules");

  // CSS 적용
  applyCSSRules(dom, cssRules);

  // DOMNode로 변환
  setNextNodeId(1);
  const domNode = convertToDOMNode(dom);

  // 실제 DOM 생성
  const realDOM = createRealDOM(domNode);
  if (realDOM) {
    container.innerHTML = "";
    container.appendChild(realDOM);
  }

  // Script 실행
  const scripts = extractScripts(dom);
  if (scripts.length > 0) {
    const eventLoop = new EventLoop();
    const bindings = createSimpleDOMBindings(container, domNode);
    const interpreter = new JSInterpreter(bindings, eventLoop);

    for (const code of scripts) {
      try {
        interpreter.run(code);
      } catch (error) {
        console.error("Script execution error:", error);
      }
    }
  }

  console.log("✅ DOM rendering complete");
}
