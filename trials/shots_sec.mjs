import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.HOME + "/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome" });
for (const [w, tag] of [[1280, "d"], [390, "m"]]) { const p = await b.newPage({ viewport: { width: w, height: 900 } }); await p.goto("http://127.0.0.1:47130/", { waitUntil: "networkidle" });
 for (const id of ["s01", "s02", "s04", "s06", "s07", "s09", "verify"]) await p.locator("#" + id).screenshot({ path: "../screenshots/sec-" + tag + "-" + id + ".png" }); }
await b.close();
