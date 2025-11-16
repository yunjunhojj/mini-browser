// apps/gui/main.ts
import { renderPageToDOM } from "../../core/renderDOM.js";

async function main() {
  const container = document.getElementById("screen") as HTMLDivElement;

  // 실제 DOM 렌더링 모드
  await renderPageToDOM({
    htmlUrl: "/demo.html",
    cssUrl: "/demo.css",
    container,
  });

  console.log("✅ Mini Browser - DOM 모드로 렌더링 완료");
}

main().catch((err) => {
  console.error("Render error:", err);
});
