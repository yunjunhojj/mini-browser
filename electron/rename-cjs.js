// electron/rename-cjs.js
// TypeScript 컴파일 후 .js를 .cjs로 변경하는 스크립트
import { renameSync, existsSync } from "fs";
import { join } from "path";

const mainJs = join(process.cwd(), "dist-electron", "main.js");
const mainCjs = join(process.cwd(), "dist-electron", "main.cjs");

if (existsSync(mainJs)) {
  renameSync(mainJs, mainCjs);
  console.log("✅ Renamed main.js to main.cjs");
}

