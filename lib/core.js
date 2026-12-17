/* 个人数字资产登记：字段、敏感内容拦截、校验、体检、CSV、清单。浏览器与 node 共用。 */
(function (root) {
  "use strict";
  var FIELDS = [
    ["name", "名称"], ["category", "类别"], ["source", "来源"], ["created", "创建时间"], ["modified", "修改时间"], ["version", "版本"], ["rights", "权利"],
    ["locations", "保存位置"], ["importance", "重要程度"], ["handover", "接管说明"], ["format", "格式"], ["checksum", "校验信息"], ["note", "备注"]
  ];
  var EXTRA = [["file", "文件名（可选）"]];
  var CATS = { "媒体": ["照片", "视频", "实况照片", "截图"], "创作与文档": ["文章", "设计作品", "代码", "演示文稿", "合同"], "知识": ["笔记", "思维导图", "读书摘录", "项目文档"], "授权与许可": ["软件授权", "订阅记录", "购买凭证"], "家庭资料": ["家庭照片", "证件扫描件索引", "重要文件索引", "家族记录"], "其他": ["临时文件", "导出包", "备份归档"] };
  var LEVELS = ["关键", "高", "中", "低"];
  var LOC_STILL_PREFERRED = ["TIFF", "TIF", "JPEG2000", "JP2", "PNG", "JPEG", "JPG"]; // LoC RFS 静态图像首选（2026-12-17 核对 loc.gov）
  function mask(s) { s = String(s); return s.length <= 4 ? "****" : s.slice(0, 2) + "****" + s.slice(-2); }
  function luhn(d) { var s = 0, alt = false; for (var i = d.length - 1; i >= 0; i--) { var n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return s % 10 === 0; }
  function idOk(id) { var w = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2], c = "10X98765432", s = 0; for (var i = 0; i < 17; i++) s += +id[i] * w[i]; return c[s % 11] === id[17].toUpperCase(); }
  /* 敏感内容：block = 拒绝保存；warn = 提醒打码 */
  function scan(text, field) {
    var t = String(text || ""), hits = [], m;
    var add = function (level, type, sample) { hits.push({ level: level, type: type, field: field || "", sample: mask(sample) }); };
    if (/(密码|口令|password|passwd|pwd|passcode|PIN码|支付密码)\s*(是|为|[:：=])\s*\S+/i.test(t)) add("block", "密码", t.match(/(密码|口令|password|passwd|pwd|passcode|PIN码|支付密码)\s*(是|为|[:：=])\s*(\S+)/i)[3]);
    else if ((m = t.match(/(密码|口令|password|passwd|pwd|PIN码)\s+([A-Za-z0-9!@#$%^&*._\-]{6,})/i)) && /\d/.test(m[2]) && !/^1password$/i.test(m[2])) add("block", "密码", m[2]);
    if ((m = t.match(/(验证码|校验码|动态码|OTP|one[- ]time code)\D{0,6}(\d{4,8})/i))) add("block", "验证码", m[2]);
    if (/-----BEGIN ([A-Z]+ )?PRIVATE KEY-----/.test(t)) add("block", "私钥", "PRIVATE KEY");
    if ((m = t.match(/\b(xprv|xpub|tprv)[1-9A-HJ-NP-Za-km-z]{100,}/))) add("block", "钱包密钥", m[0]);
    if ((m = t.match(/\b(sk-[A-Za-z0-9_\-]{16,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_\-]{30,})/))) add("block", "API 密钥", m[0]);
    if ((m = t.match(/(恢复码|备用码|recovery code|backup code|恢复密钥|recovery key)\D{0,6}([A-Za-z0-9]{4,}(?:[- ][A-Za-z0-9]{4,}){1,})/i))) add("block", "恢复码", m[2]);
    if ((m = t.match(/(激活码|序列号|license key|product key|注册码)\s*(是|为|[:：=])?\s*([A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,})/i))) add("block", "激活码 / 授权密钥", m[3]);
    var words = t.toLowerCase().match(/\b[a-z]{3,8}\b/g) || [];
    if ((words.length === 12 || words.length === 24) && /^[a-z]{3,8}(\s+[a-z]{3,8}){11}(\s+[a-z]{3,8}){0,12}\s*$/.test(t.trim().toLowerCase())) add("block", "疑似助记词", words.slice(0, 2).join(" "));
    var reId = /(^|\D)(\d{17}[\dXx])(?!\d)/g; while ((m = reId.exec(t))) if (idOk(m[2])) add("block", "身份证号", m[2]);
    var reCard = /(^|\D)(\d{13,19}|\d{4}(?:[ -]\d{4}){2,3}(?:[ -]\d{1,3})?)(?!\d)/g; while ((m = reCard.exec(t))) { var cd = m[2].replace(/[ -]/g, ""); if (cd.length >= 13 && cd.length <= 19 && luhn(cd) && !/^1[3-9]\d{9}$/.test(cd)) add("block", "银行卡号", cd); }
    var reHex = /\b[0-9a-fA-F]{64}\b/g; if (field !== "checksum") while ((m = reHex.exec(t))) add("block", "疑似私钥（64 位十六进制）", m[0]);
    var rePhone = /(^|\D)(1[3-9]\d{9})(?!\d)/g; while ((m = rePhone.exec(t))) add("warn", "手机号", m[2]);
    if ((m = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/))) add("warn", "邮箱", m[0]);
    if ((m = t.match(/(\/Users\/[^\/\s]+|\/home\/[^\/\s]+|[A-Za-z]:\\Users\\[^\\\s]+)/))) add("warn", "完整私有路径", m[0]);
    return hits;
  }
  function parseDate(s) {
    s = String(s || "").trim(); if (!s) return null;
    var m = s.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?)?)?$/); if (!m) return NaN;
    var y = +m[1], mo = m[2] ? +m[2] : 1, d = m[3] ? +m[3] : 1, h = m[4] ? +m[4] : 0, mi = m[5] ? +m[5] : 0;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return NaN;
    var dt = new Date(Date.UTC(y, mo - 1, d, h, mi)); if (dt.getUTCDate() !== d) return NaN; return dt.getTime();
  }
  function splitLoc(s) { return String(s || "").split(/[+＋;；、\n]|，|,|(?:\s+和\s+)/).map(function (x) { return x.replace(/^(主|备份|冷备份|异地|离线)[:：]\s*/, function (a) { return a; }).trim(); }).filter(Boolean); }
  var OFFLINE = /(外置|移动硬盘|硬盘|U\s?盘|NAS|光盘|蓝光|离线|异地|保险柜|冷备份|Takeout 包|导出包|纸质)/i;
  function normChecksum(s) { var m = String(s || "").trim().match(/^(?:sha-?256\s*[:：]?\s*)?([0-9a-fA-F]{64})$/i); return m ? "sha256:" + m[1].toLowerCase() : null; }
  function validate(r) {
    var e = [], w = [], k;
    for (k = 0; k < FIELDS.length; k++) { var f = FIELDS[k][0]; if (f === "checksum") continue; scan(r[f], f).forEach(function (h) { (h.level === "block" ? e : w).push(FIELDS[k][1] + "里有" + h.type + "（" + h.sample + "）" + (h.level === "block" ? "，这张表不收这类信息，请删掉" : "，建议打码")); }); }
    if (!String(r.name || "").trim()) e.push("名称必填");
    var cat = String(r.category || "").split("/"); if (!CATS[cat[0]]) e.push("类别要从 6 个一级类目里选：" + Object.keys(CATS).join("、"));
    if (LEVELS.indexOf(r.importance) < 0) e.push("重要程度只能是 关键 / 高 / 中 / 低");
    var c = parseDate(r.created), m = parseDate(r.modified);
    if (c !== null && isNaN(c)) e.push("创建时间格式不对，用 2024、2024-02 或 2024-02-10 14:30");
    if (m !== null && isNaN(m)) e.push("修改时间格式不对");
    if (c && m && !isNaN(c) && !isNaN(m) && m < c) e.push("修改时间早于创建时间");
    if (String(r.checksum || "").trim() && !normChecksum(r.checksum)) e.push("校验信息只收 SHA-256（64 位十六进制），可以用工具从本机文件算");
    var locs = splitLoc(r.locations), hi = r.importance === "关键" || r.importance === "高";
    if (!locs.length) w.push("没写保存位置");
    else if (hi && locs.length < 2) w.push("只有 1 个保存位置；关键 / 高级资产建议至少 2 处，其中 1 处离线或异地（建议值）");
    else if (hi && !locs.some(function (x) { return OFFLINE.test(x); })) w.push("保存位置里没有离线或异地副本（建议值）");
    if (hi && !String(r.handover || "").trim()) w.push("关键 / 高级资产缺接管说明");
    var fmt = String(r.format || "").toUpperCase().split(/[\/、,，\s+]+/).filter(Boolean);
    if (cat[0] === "媒体" && /照片|截图/.test(cat[1] || "") && fmt.length && !fmt.some(function (x) { return LOC_STILL_PREFERRED.indexOf(x) >= 0; })) w.push("格式 " + fmt.join("/") + " 不在美国国会图书馆静态图像首选格式（TIFF / JPEG2000 / PNG / JPEG）里，建议另存一份（建议值）");
    if (!String(r.format || "").trim()) w.push("没写格式");
    return { errors: e, warnings: w, ok: e.length === 0 };
  }
  function health(list) {
    var n = list.length, by = {}, hi = 0, hand = 0, two = 0, sum = 0, issues = [];
    LEVELS.forEach(function (l) { by[l] = 0; });
    list.forEach(function (r, i) {
      by[r.importance] = (by[r.importance] || 0) + 1;
      var H = r.importance === "关键" || r.importance === "高"; if (H) { hi++; if (String(r.handover || "").trim()) hand++; if (splitLoc(r.locations).length >= 2) two++; }
      if (normChecksum(r.checksum)) sum++;
      var v = validate(r); v.errors.concat(v.warnings).forEach(function (x) { issues.push({ i: i, name: r.name, level: v.errors.indexOf(x) >= 0 ? "错误" : "提醒", text: x, importance: r.importance }); });
    });
    var rank = { "关键": 0, "高": 1, "中": 2, "低": 3 };
    issues.sort(function (a, b) { return (a.level === b.level ? 0 : a.level === "错误" ? -1 : 1) || (rank[a.importance] - rank[b.importance]) || (a.i - b.i); });
    return { total: n, byLevel: by, high: hi, handoverPct: hi ? Math.round(hand / hi * 100) : null, twoPlacesPct: hi ? Math.round(two / hi * 100) : null, checksummed: sum, issues: issues };
  }
  /* CSV（RFC 4180） */
  function csvCell(v) { v = v == null ? "" : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(list) { var cols = FIELDS.concat(EXTRA); return "\ufeff" + [cols.map(function (c) { return c[1]; }).join(",")].concat(list.map(function (r) { return cols.map(function (c) { return csvCell(r[c[0]]); }).join(","); })).join("\r\n") + "\r\n"; }
  function parseCSV(text) {
    text = String(text).replace(/^\ufeff/, ""); var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    rows = rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ""; }); });
    if (!rows.length) return { records: [], rejected: [], unknown: [] };
    var head = rows[0].map(function (h) { return h.trim(); }), map = {}, cols = FIELDS.concat(EXTRA), unknown = [];
    head.forEach(function (h, j) { var f = cols.filter(function (c) { return c[1] === h || c[0] === h; })[0]; if (f) map[j] = f[0]; else unknown.push(h); });
    var out = [], rej = [];
    rows.slice(1).forEach(function (r, k) { var o = {}; r.forEach(function (v, j) { if (map[j]) o[map[j]] = v.replace(/^'(?=[=+\-@])/, ""); }); var v = validate(o); if (v.ok) out.push(o); else rej.push({ line: k + 2, name: o.name || "", errors: v.errors }); });
    return { records: out, rejected: rej, unknown: unknown };
  }
  /* 文件：嗅探格式、算摘要 */
  function sniff(bytes, name) {
    var b = bytes, s = function (o, str) { for (var i = 0; i < str.length; i++) if (b[o + i] !== str.charCodeAt(i)) return false; return true; };
    var ext = String(name || "").split(".").pop().toUpperCase();
    if (b[0] === 0x89 && s(1, "PNG")) return "PNG";
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "JPEG";
    if (s(0, "%PDF-")) return "PDF " + String.fromCharCode(b[5], b[6], b[7]);
    if (s(0, "GIF8")) return "GIF";
    if ((s(0, "II*\u0000") || s(0, "MM\u0000*"))) return "TIFF";
    if (s(4, "ftyp")) { var br = String.fromCharCode(b[8], b[9], b[10], b[11]); if (/hei|mif1|heix/.test(br)) return "HEIC"; if (/qt/.test(br)) return "MOV"; return "MP4"; }
    if (s(0, "PK\u0003\u0004")) return ["DOCX", "XLSX", "PPTX", "EPUB", "ODT"].indexOf(ext) >= 0 ? ext : "ZIP";
    if (s(0, "RIFF") && s(8, "WEBP")) return "WEBP";
    var txt = true; for (var i = 0; i < Math.min(b.length, 512); i++) if (b[i] === 0) { txt = false; break; }
    if (txt) return ext === "MD" ? "Markdown" : ext === "CSV" ? "CSV" : "纯文本";
    return ext || "未知";
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function digest(algo, data) { var c = (typeof crypto !== "undefined" && crypto.subtle) ? crypto : (typeof globalThis !== "undefined" ? globalThis.crypto : null); return c.subtle.digest(algo, data).then(hex); }
  function manifest(list) { return list.filter(function (r) { return normChecksum(r.checksum) && String(r.file || "").trim(); }).map(function (r) { return normChecksum(r.checksum).slice(7) + "  data/" + String(r.file).trim().replace(/^.*[\\\/]/, ""); }).join("\n") + "\n"; }
  function handoverMD(list, today) {
    var rank = { "关键": 0, "高": 1, "中": 2, "低": 3 }, o = ["# 接管清单", "", "生成日期：" + (today || "") + "。这份清单只写在哪里、怎么合法拿到，不含任何密码、验证码或密钥。", ""];
    list.slice().sort(function (a, b) { return rank[a.importance] - rank[b.importance]; }).forEach(function (r) {
      o.push("## [" + r.importance + "] " + r.name, "", "- 类别：" + (r.category || ""), "- 保存位置：" + (r.locations || "（未写）"), "- 格式：" + (r.format || "（未写）"), "- 怎么接管：" + (r.handover || "（未写，需要补）"), "");
    });
    return o.join("\n");
  }
  var API = { FIELDS: FIELDS, EXTRA: EXTRA, CATS: CATS, LEVELS: LEVELS, scan: scan, validate: validate, health: health, parseDate: parseDate, splitLoc: splitLoc, normChecksum: normChecksum, toCSV: toCSV, parseCSV: parseCSV, sniff: sniff, digest: digest, manifest: manifest, handoverMD: handoverMD, luhn: luhn, idOk: idOk };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.DA = API;
})(this);
