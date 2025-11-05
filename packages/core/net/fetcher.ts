import http from "http";
import https from "https";
import fs from "fs";

export function fetchHTML(url: string, savePath: string) {
  return new Promise<void>((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    client
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP Error ${res.statusCode}`));
          return;
        }
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          fs.writeFileSync(savePath, data, "utf8");
          console.log(`✅ HTML saved to ${savePath}`);
          resolve();
        });
      })
      .on("error", reject);
  });
}
