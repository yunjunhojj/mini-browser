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

  // 개별 margin 속성이 있으면 우선 사용, 없으면 shorthand에서 가져옴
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
  // script 태그는 레이아웃에서 제외 (렌더링되지 않음)
  if (node.name === "script") {
    return {
      nodeId: id,
      nodeType: "element",
      nodeName: "script",
      style: {},
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      children: [],
    };
  }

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
    // script 태그의 자식(텍스트 노드)도 건너뛰기
    if (c.name === "script" || (c.type === "text" && node.name === "script")) {
      continue;
    }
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
    nodeName: node.name,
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
    // script 태그의 자식(텍스트 노드)도 건너뛰기
    if (c.name === "script" || (c.type === "text" && node.name === "script")) {
      continue;
    }
    const cb = layoutElement(c, childX, cy, contentW, ctx);
    cy = cb.y + cb.h;
    box.children.push(cb);
    (c as any).__layoutBottom = cy; // contentH 계산용
  }

  // margin-box 높이까지 y 보정은 상위에서 처리하므로 여기서는 borderBox만 유지
  return box;
}
