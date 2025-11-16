"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// electron/main.ts (TypeScript, CommonJS로 컴파일)
const electron_1 = require("electron");
const path_1 = require("path");
const isDev = !electron_1.app.isPackaged;
let win = null;
async function createWindow() {
    win = new electron_1.BrowserWindow({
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
    }
    else {
        const indexHtml = (0, path_1.join)(__dirname, "../packages/apps/gui/index.html");
        await win.loadFile(indexHtml);
    }
    win.on("closed", () => {
        win = null;
    });
}
electron_1.app.whenReady().then(createWindow);
electron_1.app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        electron_1.app.quit();
    }
});
electron_1.app.on("activate", () => {
    if (electron_1.BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
//# sourceMappingURL=main.js.map