# 5일차 강의 목표

1. 파서 통합 (html + css)

⸻

## 이론: 브라우저에 파서 통합

**폴더 구조**

```
packages/
  core/
    html/lexer.ts
    html/parser.ts
    css/lexer.ts
    style/resolver.ts
    layout/engine.ts
    paint/painter.ts
apps/
  gui/
    index.html
    main.ts
```

**1️⃣ HTML + CSS 파서 통합 (이미 작성된 코드 사용)**

parseHTML, parseCSS, applyStyles 그대로 사용.
단, 이제 <style> 태그가 아닌 외부 CSS 파일을 로드할 수도 있게 확장.

```typescript
// packages/core/utils/loadResources.ts
export async function loadHTML(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTML fetch failed: ${res.statusText}`);
  return await res.text();
}

export async function loadCSS(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CSS fetch failed: ${res.statusText}`);
  return await res.text();
}
```

**1. 레이아웃 타입 정의**

```typescript
// 레이아웃에서 사용할 공용 타입
export type ComputedStyle = {
  display?: "block" | "inline";
  width?: string; // 'auto' | '100px' | '50%'
  height?: string; // 'auto' | '100px'
  margin?: string;
  padding?: string;
  border?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  borderWidth?: string;
  borderColor?: string;
  borderStyle?: "solid" | "none";
  background?: string;
  color?: string;
  fontSize?: string;
  textAlign?: "left" | "center" | "right";
};

export type LayoutBox = {
  nodeId: number;
  nodeType: "element" | "text";
  textContent?: string;
  style: ComputedStyle;
  x: number;
  y: number;
  w: number;
  h: number;
  children: LayoutBox[];
};

export type Viewport = {
  w: number;
  h: number;
};

export type DOMNode = {
  // 2일차 parser.ts의 Node와 호환된다고 가정
  type: "element" | "text";
  name?: string;
  attrs?: Record<string, string>;
  children?: DOMNode[];
  text?: string;
  computedStyle?: ComputedStyle;
  __id?: number; // 가시화용 내부 id
};
```

**2️⃣ CSS 파서 개선**

```typescript
// packages/core/css/lexer.ts
export function parseCSS(source: string): CSSRule[] {
  // Vite가 CSS를 JavaScript로 변환한 경우 처리
  let cleanSource = source;
  const viteCssMatch = source.match(
    /const\s+__vite__css\s*=\s*["']([^"']+)["']/
  );
  if (viteCssMatch) {
    cleanSource = viteCssMatch[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
  }

  // 주석 제거
  const withoutComments = cleanSource.replace(/\/\*[\s\S]*?\*\//g, "");

  const rules: CSSRule[] = [];
  const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
  let match: RegExpExecArray | null;

  while ((match = ruleRegex.exec(withoutComments))) {
    const selectorPart = match[1]?.trim();
    const bodyPart = match[2]?.trim();

    if (!selectorPart || !bodyPart) continue;

    // 선택자를 쉼표로 분리하고, 각 선택자의 앞뒤 공백/개행 제거
    const selectors = selectorPart
      .split(",")
      .map((s) =>
        s
          .replace(/[\n\r\t]+/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      )
      .filter(Boolean);

    const declarations: Record<string, string> = {};

    bodyPart.split(";").forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      const colonIndex = trimmed.indexOf(":");
      if (colonIndex === -1) return;

      const prop = trimmed.slice(0, colonIndex).trim();
      const value = trimmed.slice(colonIndex + 1).trim();

      if (prop && value) {
        declarations[prop] = value;
      }
    });

    if (selectors.length > 0 && Object.keys(declarations).length > 0) {
      rules.push({ selectors, declarations });
    }
  }

  return rules;
}
```

**3️⃣ 스타일 리졸버 개선**

```typescript
// packages/core/style/resolver.ts
export function applyStyles(dom: Node, cssRules: CSSRule[]): void {
  // 현재 노드에도 스타일 적용 (document, html, body 등)
  if (dom.type === "element") {
    dom.attrs = dom.attrs ?? {};
    const matched = matchRules(dom, cssRules);
    const computedStyle = mergeStyles(matched);
    if (Object.keys(computedStyle).length > 0) {
      (dom as Node & { computedStyle: ComputedStyle })["computedStyle"] =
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
        (child as Node & { computedStyle: ComputedStyle })["computedStyle"] =
          computedStyle;
      }
      applyStyles(child, cssRules); // recursive
    }
  }
}

function matchesSelector(node: Node, selector: string): boolean {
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
```

**4️⃣ 통합 렌더 파이프라인**

```typescript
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
  applyStyles(dom, cssRules);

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
  const result: any = {};
  for (const [key, value] of Object.entries(style)) {
    result[key] = value;
  }
  return result as ComputedStyle;
}
```

**5️⃣ GUI 앱 (Vite 기반)**

```html
<!-- apps/gui/index.html -->
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Mini Browser - Full Render Demo</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="data:," />
    <style>
      html,
      body {
        margin: 0;
        height: 100%;
        background: #f0f2f5;
      }
      #screen {
        display: block;
        margin: auto;
        background: white;
      }
    </style>
  </head>
  <body>
    <canvas id="screen"></canvas>
    <script type="module" src="/main.ts"></script>
  </body>
</html>
```

```typescript
// apps/gui/main.ts
import { renderPage } from "../../core/render.js";

async function main() {
  const canvas = document.getElementById("screen") as HTMLCanvasElement;
  const dpr = window.devicePixelRatio || 1;
  const vw = Math.min(900, window.innerWidth);
  const vh = Math.min(1200, window.innerHeight);
  canvas.width = vw * dpr;
  canvas.height = vh * dpr;
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  const ctx = canvas.getContext("2d")!;

  await renderPage({
    htmlUrl: "/demo.html",
    cssUrl: "/demo.css",
    ctx,
    viewport: { w: vw, h: vh },
    pixelRatio: dpr,
  });
}

main().catch((err) => {
  console.error("Render error:", err);
});
```

```html
<!-- apps/gui/demo.html -->
<html>
  <body>
    <div id="main" class="card">
      <h1>Hello Mini Browser</h1>
      <p>This is a simple render pipeline test.</p>
      <div class="note">This yellow box is styled with CSS.</div>
    </div>
  </body>
</html>
```

```css
/* apps/gui/demo.css */
body {
  background: #ffffff;
  font-size: 16px;
}

#main {
  background: #f6f8fa;
  border: 2px solid #e1e4e8;
  padding: 16px;
  margin: 20px;
}

h1 {
  font-size: 24px;
  color: #24292e;
  margin-bottom: 8px;
}

p {
  color: #555555;
  margin-bottom: 12px;
}

.note {
  background: #fff3cd;
  border: 1px solid #ffeeba;
  padding: 12px;
  color: #856404;
}
```

**6️⃣ 실행**

```bash
cd packages/apps/gui
npx vite
```

브라우저에서 `http://localhost:5173` 접속 →
캔버스에 실제 HTML 구조가 배경색, 보더, 텍스트까지 "렌더된 그림"으로 시각화됩니다.

**주요 개선 사항:**

- CSS 파서: Vite 변환 처리 및 선택자 개행 문자 제거
- 스타일 리졸버: 현재 노드에도 스타일 적용, border shorthand 처리
- 타입 변환: Node를 DOMNode로 안전하게 변환
