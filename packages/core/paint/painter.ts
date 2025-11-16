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
      // script 태그는 렌더링하지 않음
      if (box.nodeName === "script") {
        return;
      }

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
