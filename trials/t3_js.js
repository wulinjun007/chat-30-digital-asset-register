// t3（JS 一侧）：用 lib/core.js 算 SHA-256 / SHA-512、嗅探格式、导出 BagIt 清单
const DA = require("../lib/core.js"); const fs = require("fs"); const path = require("path");
(async () => {
  const dir = path.join(__dirname, "samples"); const out = {}; const recs = [];
  for (const f of fs.readdirSync(dir).sort()) {
    const b = fs.readFileSync(path.join(dir, f));
    const s256 = await DA.digest("SHA-256", b), s512 = await DA.digest("SHA-512", b);
    out[f] = { sha256: s256, sha512: s512, format: DA.sniff(new Uint8Array(b), f), bytes: b.length };
    recs.push({ name: f, category: "其他/备份归档", importance: "低", file: f, checksum: "sha256:" + s256 });
  }
  fs.writeFileSync(path.join(__dirname, "manifest-ours.txt"), DA.manifest(recs));
  fs.writeFileSync(path.join(__dirname, "t3_js.json"), JSON.stringify(out, null, 1)); console.log(Object.keys(out).length + " files");
})();
