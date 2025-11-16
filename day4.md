# 4일차 강의 목표

1. LayoutEngine: DOM + computedStyle → LayoutBox(x, y, w, h) 생성
2. Painter: LayoutBox들을 <canvas>에 배경/보더/텍스트 순서로 그리기
3. Vite 개발 서버로 데모 페이지 띄우기

⸻

## 이론: 브라우저의 HTML 파서 구조

**폴더 구조**

````
minibrowser/
  packages/
    core/
      html/...
      css/...
      style/...
      layout/
        engine.ts
        types.ts
      paint/
        painter.ts
  apps/
    gui/
      index.html
      main.ts
      vite.config.ts
```

**vite 추가**

```bash
cd minibrowser
yarn add -D vite
````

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

**2. 블록 레이아웃 엔진(최소 버전)**

제약:
• Block-only 흐름: 모든 요소를 수직으로 쌓는다.
• 가로폭은 부모 content 박스 기준으로 계산.
• 높이는 내용(텍스트)와 height 지정에 따라 결정.
• 마진/패딩/보더는 px만 지원. 퍼센트/auto는 단순화.

```typescript
// packages/core/layout/engine.ts
import type { DOMNode, LayoutBox, Viewport, ComputedStyle } from "./types.js";

export type CanvasRenderingContext2D = {
  font: string;
  measureText(text: string): { width: number };
};

type Edge = { top: number; right: number; bottom: number; left: number };

function px(v?: string, base = 0): number {
  if (!v || v === "auto" || typeof v !== "string") return 0;
  if (v.endsWith("px")) return parseFloat(v);
  if (v.endsWith("%")) return (parseFloat(v) / 100) * base;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function edgePx(
  style: ComputedStyle,
  names: [string, string, string, string],
  baseW: number
): Edge {
  const [t, r, b, l] = names.map(
    (n) => style[n as keyof ComputedStyle] as string | undefined
  );
  return {
    top: px(t, baseW),
    right: px(r, baseW),
    bottom: px(b, baseW),
    left: px(l, baseW),
  };
}

// shorthand 처리: margin / padding / borderWidth
function expandEdges(style: ComputedStyle, baseW: number) {
  const expand = (sh?: string): [string, string, string, string] => {
    if (!sh) return ["0", "0", "0", "0"];
    const parts = sh.split(/\s+/);
    if (parts.length === 1) return [sh, sh, sh, sh];
    if (parts.length === 2)
      return [parts[0] ?? "", parts[1] ?? "", parts[0] ?? "", parts[1] ?? ""];
    if (parts.length === 3)
      return [parts[0] ?? "", parts[1] ?? "", parts[2] ?? "", parts[1] ?? ""];
    return [parts[0] ?? "", parts[1] ?? "", parts[2] ?? "", parts[3] ?? ""];
  };

  const marginExpanded = expand(style.margin);
  const paddingExpanded = expand(style.padding);

  const m = edgePx(
    {
      marginTop: (style.marginTop ?? marginExpanded[0]) as any,
      marginRight: (style.marginRight ?? marginExpanded[1]) as any,
      marginBottom: (style.marginBottom ?? marginExpanded[2]) as any,
      marginLeft: (style.marginLeft ?? marginExpanded[3]) as any,
    } as any,
    ["marginTop", "marginRight", "marginBottom", "marginLeft"],
    baseW
  );

  const p = edgePx(
    {
      paddingTop: (style.paddingTop ?? paddingExpanded[0]) as any,
      paddingRight: (style.paddingRight ?? paddingExpanded[1]) as any,
      paddingBottom: (style.paddingBottom ?? paddingExpanded[2]) as any,
      paddingLeft: (style.paddingLeft ?? paddingExpanded[3]) as any,
    } as any,
    ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
    baseW
  );

  const bw = expand(style.borderWidth ?? "0");
  const b = {
    top: px(bw[0], baseW),
    right: px(bw[1], baseW),
    bottom: px(bw[2], baseW),
    left: px(bw[3], baseW),
  };

  return { margin: m, padding: p, border: b };
}

let NODE_SEQ = 1;

export function layout(
  dom: DOMNode,
  viewport: Viewport,
  ctxForTextMeasure?: CanvasRenderingContext2D
): LayoutBox {
  // 루트 박스
  const root: LayoutBox = {
    nodeId: dom.__id ?? (dom.__id = NODE_SEQ++),
    nodeType: dom.type,
    style: dom.computedStyle ?? {},
    x: 0,
    y: 0,
    w: viewport.w,
    h: 0,
    children: [],
  };

  // 문서 루트의 자식들을 블록으로 흐르게
  let cursorY = 0;
  const contentWidth = viewport.w;

  const children = dom.children ?? [];
  for (const child of children) {
    const childBox = layoutElement(
      child,
      0,
      cursorY,
      contentWidth,
      ctxForTextMeasure
    );
    cursorY = childBox.y + childBox.h;
    root.children.push(childBox);
  }

  root.h = cursorY;
  return root;
}

function layoutElement(
  node: DOMNode,
  offsetX: number,
  offsetY: number,
  parentContentW: number,
  ctx?: CanvasRenderingContext2D
): LayoutBox {
  const id = node.__id ?? (node.__id = NODE_SEQ++);
  const style = node.computedStyle ?? {};

  if (node.type === "text") {
    // 텍스트 노드는 한 줄 텍스트만 지원
    const fontSize = px(style.fontSize) || 16;
    if (ctx) ctx.font = `${fontSize}px sans-serif`;
    const text = (node.text ?? "").trim();
    const w = ctx
      ? Math.ceil(ctx.measureText(text).width)
      : text.length * (fontSize * 0.6);
    const h = Math.ceil(fontSize * 1.2);
    return {
      nodeId: id,
      nodeType: "text",
      textContent: text,
      style,
      x: offsetX,
      y: offsetY,
      w,
      h,
      children: [],
    };
  }

  // element
  const { margin, padding, border } = expandEdges(style, parentContentW);
  // margin-box 좌표
  let x = offsetX + margin.left;
  let y = offsetY + margin.top;

  // content width 계산
  const specifiedW = style.width ? px(style.width, parentContentW) : NaN;
  const borderBoxW = Number.isFinite(specifiedW)
    ? specifiedW + padding.left + padding.right + border.left + border.right
    : parentContentW - (margin.left + margin.right);

  const contentW = Math.max(
    0,
    borderBoxW - padding.left - padding.right - border.left - border.right
  );

  // 자식 배치(블록 흐름)
  let cursorY = y + border.top + padding.top;
  const childX = x + border.left + padding.left;
  for (const c of node.children ?? []) {
    const cb = layoutElement(c, childX, cursorY, contentW, ctx);
    cursorY = cb.y + cb.h;
  }

  // content height: 지정 없으면 children 합산
  let contentH: number;
  if (style.height) contentH = px(style.height);
  else {
    const lastChild = (node.children ?? []).at(-1) as any;
    const lastBottom = lastChild
      ? lastChild.__layoutBottom ?? cursorY
      : cursorY;
    contentH = Math.max(0, lastBottom - (y + border.top + padding.top));
  }

  const borderBoxH =
    contentH + padding.top + padding.bottom + border.top + border.bottom;
  const marginBoxH = borderBoxH + margin.top + margin.bottom;

  const box: LayoutBox = {
    nodeId: id,
    nodeType: "element",
    style,
    x,
    y,
    w: borderBoxW,
    h: borderBoxH,
    children: [],
  };

  // children을 다시 생성(위 루프에서 LayoutBox가 필요하니, 한 번 더 순회)
  let cy = y + border.top + padding.top;
  for (const c of node.children ?? []) {
    const cb = layoutElement(c, childX, cy, contentW, ctx);
    cy = cb.y + cb.h;
    box.children.push(cb);
    (c as any).__layoutBottom = cy; // contentH 계산용
  }

  // margin-box 높이까지 y 보정은 상위에서 처리하므로 여기서는 borderBox만 유지
  return box;
}
```

설명:
• 오늘은 블록 레이아웃만 지원한다. 텍스트는 한 줄 측정만 한다.
• expandEdges로 margin/padding/border shorthand를 px로 풀어 height/width 계산에 사용한다.

**3. 캔버스 페인터**

```typescript
// packages/core/paint/painter.ts
import type { LayoutBox } from "../layout/types.js";

export type PaintOptions = {
  ctx: CanvasRenderingContext2D;
  pixelRatio?: number; // HiDPI 보정
};

export function paint(root: LayoutBox, { ctx, pixelRatio = 1 }: PaintOptions) {
  ctx.save();
  ctx.scale(pixelRatio, pixelRatio);

  // 루트 배경
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, root.w, root.h);

  traverse(root, (box) => {
    if (box.nodeType === "element") {
      const bg = box.style.background ?? "";
      if (bg && bg !== "none") {
        ctx.fillStyle = bg;
        ctx.fillRect(box.x, box.y, box.w, box.h);
      }

      // border (단순 solid)
      const bw = parseEdge(box.style.borderWidth);
      const bc = box.style.borderColor ?? "#000000";
      if (bw.top || bw.right || bw.bottom || bw.left) {
        ctx.strokeStyle = bc;
        // top
        if (bw.top) {
          ctx.lineWidth = bw.top;
          ctx.beginPath();
          ctx.moveTo(box.x, box.y);
          ctx.lineTo(box.x + box.w, box.y);
          ctx.stroke();
        }
        // right
        if (bw.right) {
          ctx.lineWidth = bw.right;
          ctx.beginPath();
          ctx.moveTo(box.x + box.w, box.y);
          ctx.lineTo(box.x + box.w, box.y + box.h);
          ctx.stroke();
        }
        // bottom
        if (bw.bottom) {
          ctx.lineWidth = bw.bottom;
          ctx.beginPath();
          ctx.moveTo(box.x, box.y + box.h);
          ctx.lineTo(box.x + box.w, box.y + box.h);
          ctx.stroke();
        }
        // left
        if (bw.left) {
          ctx.lineWidth = bw.left;
          ctx.beginPath();
          ctx.moveTo(box.x, box.y);
          ctx.lineTo(box.x, box.y + box.h);
          ctx.stroke();
        }
      }
    } else if (box.nodeType === "text" && box.textContent) {
      const fontSize = parsePx(box.style.fontSize) || 16;
      ctx.font = `${fontSize}px sans-serif`;
      ctx.fillStyle = box.style.color ?? "#111111";

      const align = box.style.textAlign ?? "left";
      ctx.textAlign = align as CanvasTextAlign;
      const baseline = "top";
      ctx.textBaseline = baseline as CanvasTextBaseline;

      let tx = box.x;
      if (align === "center") tx = box.x + box.w / 2;
      if (align === "right") tx = box.x + box.w;
      ctx.fillText(box.textContent, tx, box.y);
    }
  });

  ctx.restore();
}

function traverse(box: LayoutBox, fn: (b: LayoutBox) => void) {
  fn(box);
  for (const c of box.children) traverse(c, fn);
}

function parsePx(v?: string): number {
  if (!v || typeof v !== "string") return 0;
  if (v.endsWith("px")) return parseFloat(v);
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function parseEdge(v?: string) {
  if (!v) return { top: 0, right: 0, bottom: 0, left: 0 };
  const parts = v
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const toPx = (s: string) => parsePx(s);
  if (parts.length === 1) {
    const p = toPx(parts[0] ?? "");
    return { top: p, right: p, bottom: p, left: p };
  }
  if (parts.length === 2) {
    const v = toPx(parts[0] ?? ""),
      h = toPx(parts[1] ?? "");
    return { top: v, right: h, bottom: v, left: h };
  }
  if (parts.length === 3) {
    const t = toPx(parts[0] ?? ""),
      h = toPx(parts[1] ?? ""),
      b = toPx(parts[2] ?? "");
    return { top: t, right: h, bottom: b, left: h };
  }
  const [t, r, b, l] = parts.map((s) => toPx(s ?? ""));
  return { top: t, right: r, bottom: b, left: l };
}
```

**4. GUI 앱: 캔버스 연결**

```html
<!-- apps/gui/index.html -->
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>MiniBrowser Paint Demo</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      html,
      body {
        margin: 0;
        height: 100%;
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
import { layout } from "../../core/layout/engine.js";
import { paint } from "../../core/paint/painter.js";
import type { DOMNode } from "../../core/layout/types.js";

// 데모용 DOM(실전에서는 2/3일차 parser + styleResolver 결과를 사용)
const dom: DOMNode = {
  type: "element",
  name: "document",
  computedStyle: {},
  children: [
    {
      type: "element",
      name: "div",
      computedStyle: {
        display: "block",
        background: "#f6f8fa",
        borderWidth: "1px",
        borderColor: "#e1e4e8",
        padding: "16px",
        width: "auto",
      },
      children: [
        {
          type: "text",
          text: "Hello Mini Browser!",
          computedStyle: { fontSize: "20px", color: "#24292e" },
        },
      ],
    },
    {
      type: "element",
      name: "div",
      computedStyle: {
        display: "block",
        background: "#ffd666",
        padding: "12px 16px",
        margin: "12px 0",
        borderWidth: "2px",
        borderColor: "#caa53b",
      },
      children: [
        {
          type: "text",
          text: "Block layout stacks vertically.",
          computedStyle: { fontSize: "16px" },
        },
      ],
    },
    {
      type: "element",
      name: "div",
      computedStyle: {
        display: "block",
        background: "#e6fffb",
        borderWidth: "1px",
        borderColor: "#87e8de",
        padding: "8px 12px",
      },
      children: [
        {
          type: "text",
          text: "And text paints inside each box.",
          computedStyle: { fontSize: "16px", color: "#005f56" },
        },
      ],
    },
  ],
};

function bootstrap() {
  const canvas = document.getElementById("screen") as HTMLCanvasElement;
  const dpr = window.devicePixelRatio || 1;
  const viewportW = Math.min(900, window.innerWidth);
  const viewportH = Math.min(1200, window.innerHeight);
  canvas.width = Math.floor(viewportW * dpr);
  canvas.height = Math.floor(viewportH * dpr);
  canvas.style.width = `${viewportW}px`;
  canvas.style.height = `${viewportH}px`;

  const ctx = canvas.getContext("2d")!;
  // 텍스트 측정을 위해 ctx 전달
  const root = layout(dom, { w: viewportW, h: viewportH }, ctx);
  paint(root, { ctx, pixelRatio: dpr });

  // 디버그: 박스 경계선 오버레이(선택)
  // drawDebug(ctx, root, dpr);
}

bootstrap();

// 선택: 레이아웃 박스 테두리 시각화
/*
function drawDebug(ctx: CanvasRenderingContext2D, box: any, dpr: number) {
  ctx.save(); ctx.scale(dpr, dpr);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.setLineDash([4,4]);
  (function walk(b: any) {
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    for (const c of b.children) walk(c);
  })(box);
  ctx.restore();
}
*/
```

```typescript
// apps/gui/vite.config.ts
import { defineConfig } from "vite";

export default defineConfig({
  root: ".",
  server: { port: 5173 },
});
```

**5. TypeScript 설정 (tsconfig.json)**

브라우저 DOM 타입을 인식하기 위해 `lib`에 `"dom"`을 추가해야 합니다:

```json
{
  "compilerOptions": {
    "lib": ["esnext", "dom"]
    // ... 기타 설정
  }
}
```

**6. 실행**

```bash
cd packages/apps/gui
npx vite
```
