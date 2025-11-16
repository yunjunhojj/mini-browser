# 8일차 강의 목표

아래는 지금 프로젝트에 추가하면 돌아가는 최소 골격입니다.

1. 설치

```bash
yarn add -D electron electron-builder cross-env npm-run-all chokidar-cli @types/electron
```

2. 프로젝트 구조(추가)

```
packages/
  apps/
    gui/
      index.html
      main.ts           # (기존) 캔버스 진입점
electron/
  main.ts               # Electron 메인 프로세스
  rename-cjs.js         # .js를 .cjs로 변경하는 스크립트
  tsconfig.json          # Electron용 TypeScript 설정
package.json            # 스크립트/빌드 설정 추가
```

3. main 수정

```ts
// electron/main.ts (TypeScript, CommonJS로 컴파일)
import { app, BrowserWindow } from "electron";
import { join } from "path";

const isDev = !app.isPackaged;
let win: BrowserWindow | null = null;

async function createWindow() {
  win = new BrowserWindow({
    width: 1000,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    await win.loadURL("http://localhost:5173");
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    const indexHtml = join(__dirname, "../packages/apps/gui/index.html");
    await win.loadFile(indexHtml);
  }

  win.on("closed", () => {
    win = null;
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
```

> `electron/tsconfig.json`은 `dist-electron/main.js`로 컴파일되도록 `module: "CommonJS"`와 `outDir`을 별도로 지정했습니다. 하지만 `package.json`에 `"type": "module"`이 설정되어 있어, CommonJS 파일을 `.cjs` 확장자로 변경해야 합니다. `rename-cjs.js` 스크립트가 이를 자동으로 처리합니다.

3-1. rename-cjs.js 추가

```js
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
```

4. json 수정

```json
// package.json 발췌
{
  "main": "dist-electron/main.cjs",
  "scripts": {
    "dev:web": "vite --config packages/apps/gui/vite.config.ts",
    "watch:tsc": "tsc -w -p electron/tsconfig.json",
    "watch:rename": "chokidar dist-electron/main.js -c \"node electron/rename-cjs.js\"",
    "watch:electron": "yarn run build:electron && npx npm-run-all --parallel watch:tsc watch:rename",
    "prestart:electron": "yarn run build:electron",
    "start:electron": "cross-env ELECTRON_ENABLE_LOGGING=1 electron .",
    "dev:electron": "npx npm-run-all --parallel watch:electron start:electron",
    "dev": "npx npm-run-all --parallel dev:web dev:electron",
    "build:web": "vite build --config packages/apps/gui/vite.config.ts",
    "build:electron": "tsc -p electron/tsconfig.json && node electron/rename-cjs.js",
    "build": "yarn run build:web && yarn run build:electron",
    "dist": "electron-builder"
  },
  "build": {
    "appId": "com.example.minibrowser",
    "files": [
      "dist/**",
      "dist-electron/**",
      "packages/apps/gui/**",
      "electron/**",
      "package.json"
    ],
    "extraMetadata": {
      "main": "dist-electron/main.cjs"
    }
  },
  "devDependencies": {
    "@types/electron": "^1.6.10",
    "electron": "^31.0.0",
    "electron-builder": "^24.13.3",
    "cross-env": "^7.0.3",
    "npm-run-all": "^4.1.5",
    "chokidar-cli": "^3.0.0"
  }
}
```

> **중요**: `package.json`에 `"type": "module"`이 설정되어 있어, CommonJS로 컴파일된 파일은 `.cjs` 확장자를 사용해야 합니다. `build:electron`은 TypeScript 컴파일 후 `rename-cjs.js`를 실행하여 `main.js`를 `main.cjs`로 변경합니다. `watch:electron`은 초기 빌드 후 TypeScript watch 모드와 파일 변경 감시(`chokidar`)를 병렬로 실행하여, 파일이 변경될 때마다 자동으로 `.cjs`로 이름을 변경합니다.

5. 개발 모드 실행

```bash
# 터미널 1
yarn run dev:web
# 터미널 2 (tsc watch + electron 동시 실행)
yarn run dev:electron
# 또는 전체 한 번에
yarn run dev
```

```bash
yarn run build
yarn run dist
```
