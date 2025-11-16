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

  const renderResult = await renderPage({
    htmlUrl: "/demo.html",
    cssUrl: "/demo.css",
    ctx,
    viewport: { w: vw, h: vh },
    pixelRatio: dpr,
  });

  // 캔버스 클릭 이벤트 처리
  canvas.addEventListener("click", (e) => {
    console.log("🎯 Canvas clicked at:", e.clientX, e.clientY);
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * (canvas.width / rect.width)) / dpr;
    const y = ((e.clientY - rect.top) * (canvas.height / rect.height)) / dpr;
    console.log("📍 Transformed coordinates:", x, y);
    renderResult?.handleClick(x, y);
  });
}

main().catch((err) => {
  console.error("Render error:", err);
});
