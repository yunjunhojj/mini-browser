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
