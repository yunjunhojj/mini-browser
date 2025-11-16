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
  drawDebug(ctx, root, dpr);
}

bootstrap();

// 선택: 레이아웃 박스 테두리 시각화
function drawDebug(ctx: CanvasRenderingContext2D, box: any, dpr: number) {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.setLineDash([4, 4]);
  (function walk(b: any) {
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    for (const c of b.children) walk(c);
  })(box);
  ctx.restore();
}
