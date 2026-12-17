// t5：页面与「资产登记簿」检查。node t5_page.mjs <baseUrl> <out.json> [shotDir]
import { chromium } from "playwright-core"; import fs from "node:fs"; import crypto from "node:crypto";
const base = process.argv[2] || "http://127.0.0.1:47130/"; const outF = process.argv[3] || "t5_result.json"; const shots = process.argv[4];
const png = new URL("./samples/photo.png", import.meta.url).pathname; const pngSha = crypto.createHash("sha256").update(fs.readFileSync(png)).digest("hex");
const browser = await chromium.launch({ executablePath: process.env.HOME + "/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome" });
const checks = []; const ok = (name, cond, detail) => checks.push({ name, ok: !!cond, detail: detail === undefined ? "" : String(detail) });
const host = new URL(base).host;
async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, locale: "zh-CN", timezoneId: "Asia/Shanghai" }); const p = await ctx.newPage();
  const errs = [], ext = [], bad = [];
  p.on("pageerror", e => errs.push(e.message)); p.on("request", q => { const u = new URL(q.url()); if (!["data:", "blob:"].includes(u.protocol) && u.host !== host) ext.push(q.url()); });
  p.on("response", r => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) bad.push(r.status() + " " + r.url()); });
  await p.goto(base, { waitUntil: "networkidle" }); await p.waitForSelector("#f-category option", { state: "attached" });
  return { ctx, p, errs, ext, bad };
}
async function down(p, sel) { const [d] = await Promise.all([p.waitForEvent("download"), p.click(sel)]); const buf = fs.readFileSync(await d.path()); return { name: d.suggestedFilename(), text: buf.toString("utf8"), size: buf.length }; }
const rows = p => p.$$eval("#l-body tr", t => t.length);
const A = await open(1280, 900); const p = A.p;
try {

ok("打开时登记表为空，显示空状态", (await rows(p)) === 0 && await p.isVisible("#l-empty"));
ok("类别下拉有 6 个一级类目", (await p.$$("#f-category optgroup")).length === 6);
await p.click("#b-demo"); const n0 = await rows(p); ok("载入示例：6 条", n0 === 6, n0);
ok("载入后示例按钮变为不可用，不会重复载入", await p.isDisabled("#b-demo") && (await p.textContent("#b-demo")) === "示例已载入" && (await rows(p)) === 6);
await p.fill("#f-name", "邮箱账号"); await p.selectOption("#f-category", { index: 1 }); await p.fill("#f-note", "密码是 abc12345");
await p.click("#b-save"); const fm = await p.textContent("#f-msg");
ok("备注里写了密码：拦住不保存", (await rows(p)) === 6 && (await p.$$("#f-msg li.warn")).length >= 1, fm.slice(0, 60));
await p.fill("#f-note", "4111 1111 1111 1111"); await p.click("#b-save"); ok("备注里是能过 Luhn 校验的卡号：拦住", (await rows(p)) === 6, (await p.textContent("#f-msg")).slice(0, 60));
await p.click("#b-reset");
await p.fill("#f-name", "家庭合影 2024"); await p.selectOption("#f-category", { index: 1 }); await p.selectOption("#f-importance", "关键");
await p.setInputFiles("#f-hash", png); await p.waitForFunction(() => /已算出|读不了/.test(document.querySelector("#f-msg").textContent));
const ck = await p.inputValue("#f-checksum"), fmt = await p.inputValue("#f-format");
ok("从本机文件算出的 SHA-256 与 node crypto 一致，格式认作 PNG", ck === "sha256:" + pngSha && /PNG/i.test(fmt), fmt + " " + ck.slice(0, 20));
await p.fill("#f-locations", "外置硬盘 A + 云盘"); await p.click("#b-save"); const fm2 = await p.textContent("#f-msg");
ok("关键资产没写接管说明：能保存，但给出提醒", (await rows(p)) === 7 && fm2.includes("已保存") && fm2.includes("接管"), fm2.slice(0, 80));
await p.fill("#l-q", "合影"); const nq = await rows(p); ok("搜索能筛选", nq >= 1 && nq < 7, nq); await p.fill("#l-q", "");
await p.selectOption("#l-imp", "关键"); const nk = await rows(p); ok("按重要程度筛「关键」", nk >= 1 && nk < 7, nk); await p.selectOption("#l-imp", "");
await p.click("#tab-b"); const tiles = await p.$$eval("#h-tiles .tile b", t => t.map(x => x.textContent));
ok("体检：5 个指标，总数 7", tiles.length === 5 && tiles[0] === "7", tiles.join("/"));
const iss = await p.$$("#h-issues > li"); const ib = await p.$$("#h-issues > li .is-h button"); const names = await p.$$eval("#h-issues > li .is-h span", e => e.map(x => x.textContent)); ok("体检按资产分组列问题，每个资产一行、一个「去改」", iss.length >= 1 && ib.length === iss.length && new Set(names).size === names.length, iss.length + " 个资产");
const it = await p.textContent("#h-issues"); ok("体检点出「家庭合影 2024」缺接管说明", it.includes("家庭合影 2024") && it.includes("接管"));
await p.click("#h-issues li:has-text('家庭合影 2024') button"); ok("「去改」回到登记页并填入这一条", await p.isVisible("#pane-a") && (await p.inputValue("#f-name")) === "家庭合影 2024" && (await p.textContent("#b-save")).includes("更新"));
await p.fill("#f-handover", "硬盘在书房抽屉；家人按遗嘱执行人流程申请云盘数据"); await p.click("#b-save"); ok("更新后条数不变", (await rows(p)) === 7, (await p.textContent("#f-msg")).slice(0, 40));
await p.click("#tab-c");
const csv = await down(p, "#b-csv"); ok("导出 CSV：带 BOM、7 行数据、13+1 列表头", csv.text.charCodeAt(0) === 0xfeff && csv.text.trim().split(/\r?\n/).length === 8, csv.name);
const js = await down(p, "#b-json"); ok("导出 JSON：7 条", JSON.parse(js.text).length === 7, js.name);
const mf = await down(p, "#b-manifest"); ok("导出 BagIt manifest：含 photo.png 的 SHA-256", mf.name === "manifest-sha256.txt" && mf.text.includes(pngSha + "  data/photo.png"), mf.text.trim().split("\n")[0].slice(0, 90));
await p.click("#tab-b"); const hd = await down(p, "#b-hand"); await p.click("#tab-c"); ok("导出接管清单 Markdown：关键资产在内、没有密码字样的内容", hd.name.endsWith(".md") && hd.text.includes("家庭合影 2024") && !hd.text.includes("abc12345"), hd.name);
const imp = await p.evaluate(() => DA.toCSV([{ name: "导入测试 A", category: "创作与文档", importance: "中" }, { name: "导入测试 B", category: "创作与文档", importance: "中", note: "密码 hunter22" }]));
await p.selectOption("#i-mode", "append"); await p.fill("#i-text", imp); await p.click("#b-import"); const im = await p.textContent("#i-msg");
ok("导入 CSV：合格的 1 条进来，带密码的那行被拒并说明行号", (await rows(p)) === 8 && im.includes("导入 1 条") && /第 \d+ 行「导入测试 B」没导入/.test(im), im.slice(0, 80));
await p.fill("#i-text", "[{bad json"); await p.click("#b-import"); ok("坏 JSON 给出错误，不改数据", (await p.textContent("#i-msg")).includes("JSON") && (await rows(p)) === 8);
await p.click("#tab-a"); p.once("dialog", d => d.accept()); await p.click("#l-body tr:last-child button:has-text('删除')"); ok("删除先确认，确认后少一条", (await rows(p)) === 7);
p.once("dialog", d => d.dismiss()); await p.click("#l-body tr:last-child button:has-text('删除')"); ok("取消确认则不删", (await rows(p)) === 7);
await p.reload({ waitUntil: "networkidle" }); ok("刷新后登记还在（只存本机）", (await rows(p)) === 7);
await p.focus("#tab-a"); await p.keyboard.press("ArrowRight"); ok("方向键能切换标签页", await p.isVisible("#pane-b") && (await p.evaluate(() => document.activeElement.id)) === "tab-b");
await p.click("#tab-a");
} catch (e) { ok("交互流程未中断", false, e.message.split("\n")[0]); }
const secs = await p.$$eval("main > section", s => s.map(x => x.id)); ok("验证只在最后一节 #verify", secs[secs.length - 1] === "verify" && secs.filter(x => x === "verify").length === 1 && secs.length === 10, secs.join(","));
const body = await p.textContent("body"); ok("页面标注「AI 生成」和「来源：用户 Grok 对话，未独立核验」", (body.match(/AI 生成/g) || []).length >= 2 && body.includes("来源：用户 Grok 对话，未独立核验"));
if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: shots + "/01-top.png" }); await p.locator("#tool").screenshot({ path: shots + "/02-tool.png" }); await p.locator("#s03").screenshot({ path: shots + "/03-repos.png" }); await p.click("#tab-b"); await p.locator("#tool").screenshot({ path: shots + "/06-health.png" }); await p.click("#tab-a"); }
await p.evaluate(() => { document.querySelectorAll("img").forEach(i => i.loading = "eager"); window.scrollTo(0, document.body.scrollHeight); }); await p.waitForTimeout(1500);
const badImg = await p.$$eval("img", els => els.filter(e => !e.complete || e.naturalWidth === 0).map(e => e.getAttribute("src")));
ok("全部图片加载成功", badImg.length === 0, (await p.$$("img")).length + " 张" + (badImg.length ? "，失败：" + badImg.join(",") : ""));
await p.addScriptTag({ path: new URL("./node_modules/axe-core/axe.min.js", import.meta.url).pathname });
const ax = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }); return { v: r.violations.map(v => v.id + "(" + v.nodes.length + ")"), d: r.violations.flatMap(v => v.nodes.slice(0, 3).map(n => n.target.join(" ") + " " + (n.any[0]?.message || "").slice(0, 90))), passes: r.passes.length }; });
ok("axe（WCAG 2.1 AA）0 项违规", ax.v.length === 0, ax.v.length ? ax.v.join(",") + " :: " + ax.d.join(" || ") : "通过 " + ax.passes + " 条规则");
ok("没有 JS 报错", A.errs.length === 0, A.errs.join(" | "));
ok("不请求外部资源", A.ext.length === 0, A.ext.slice(0, 3).join(" "));
ok("没有 4xx/5xx", A.bad.length === 0, A.bad.slice(0, 3).join(" "));
const M = await open(390, 844); const ov = await M.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok("手机宽 390px 无横向溢出", ov <= 0, ov + "px");
await M.p.click("#b-demo"); const bx = await M.p.locator("#l-body tr:first-child button:has-text('删除')").boundingBox(); ok("手机上登记列表的「删除」按钮在屏幕内，不用横向滑", bx && bx.x + bx.width <= 390, bx ? Math.round(bx.x + bx.width) + "px" : "无");
if (shots) { await M.p.screenshot({ path: shots + "/04-mobile.png" }); await M.p.locator("#tool").screenshot({ path: shots + "/05-mobile-tool.png" }); }
await browser.close();
const passed = checks.filter(c => c.ok).length;
fs.writeFileSync(outF, JSON.stringify({ base, at: new Date().toISOString(), passed, total: checks.length, checks }, null, 1));
console.log(passed + "/" + checks.length); checks.filter(c => !c.ok).forEach(c => console.log("FAIL", c.name, c.detail));
