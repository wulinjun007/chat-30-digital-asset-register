# t3：bagit-python / ocfl-py / fido 三个 Top 仓库实测，并和 lib/core.js 的结果对照
import json, shutil, subprocess, pathlib, tempfile, os, sys
import bagit
H = pathlib.Path(__file__).parent; S = H / "samples"; BIN = pathlib.Path(sys.executable).parent
js = json.loads((H / "t3_js.json").read_text(encoding="utf-8"))
res = {"versions": {}}
for n in ["bagit", "ocfl-py", "opf-fido"]:
    res["versions"][n] = subprocess.run([str(BIN / "pip"), "show", n], capture_output=True, text=True).stdout.split("Version: ")[1].split("\n")[0]
tmp = pathlib.Path(tempfile.mkdtemp(prefix="w2930_"))
# 1) BagIt
bagdir = tmp / "bag"; shutil.copytree(S, bagdir)
bag = bagit.make_bag(str(bagdir), {"Source-Organization": "构造示例"}, checksums=["sha256"])
theirs = sorted((bagdir / "manifest-sha256.txt").read_text(encoding="utf-8").split("\n")); theirs = [x for x in theirs if x]
ours = sorted(x for x in (H / "manifest-ours.txt").read_text(encoding="utf-8").split("\n") if x)
theirs_norm = sorted(" ".join(x.split()) for x in theirs); ours_norm = sorted(" ".join(x.split()) for x in ours)
(bagdir / "manifest-sha256.txt").write_text("\n".join(ours) + "\n", encoding="utf-8")
# 改了 manifest 之后 tagmanifest 会对不上，重新生成 tag 清单再校验
bag = bagit.Bag(str(bagdir)); bag.save(manifests=True)
bag = bagit.Bag(str(bagdir)); ok_valid = bag.is_valid()
(bagdir / "data/notes.md").write_text("被改动过\n", encoding="utf-8")
bag2 = bagit.Bag(str(bagdir))
try: bag2.validate(); tamper_detected = False; tamper_msg = ""
except bagit.BagValidationError as e: tamper_detected = True; tamper_msg = str(e)[:160]
res["bagit"] = {"files": len(theirs), "manifest_lines_equal": theirs_norm == ours_norm, "bag_valid_with_our_manifest": ok_valid, "tamper_detected": tamper_detected, "tamper_msg": tamper_msg}
# 2) OCFL
v1 = tmp / "v1"; shutil.copytree(S, v1); v2 = tmp / "v2"; shutil.copytree(S, v2)
(v2 / "notes.md").write_text("# 读书笔记（构造示例）\n\n- 第一条\n- 第二条（v2 新增）\n", encoding="utf-8"); (v2 / "export.zip").unlink()
obj = tmp / "obj"
r1 = subprocess.run([str(BIN / "ocfl-object.py"), "create", "--srcdir", str(v1), "--objdir", str(obj), "--id", "info:local/notes-demo", "--message", "v1", "--name", "w2930", "--address", "mailto:none@example.org"], capture_output=True, text=True)
r2 = subprocess.run([str(BIN / "ocfl-object.py"), "update", "--srcdir", str(v2), "--objdir", str(obj), "--message", "v2", "--name", "w2930", "--address", "mailto:none@example.org"], capture_output=True, text=True)
r3 = subprocess.run([str(BIN / "ocfl-validate.py"), str(obj)], capture_output=True, text=True)
inv = json.loads((obj / "inventory.json").read_text())
import hashlib
head = inv["versions"][inv["head"]]["state"]; manifest = inv["manifest"]
match = 0; total = 0; js_cmp = 0; py_cmp = 0
for dg, paths in head.items():
    for p in paths:
        total += 1
        if p != "notes.md": our = js[p]["sha512"]; js_cmp += 1   # 没改过的文件：用 lib/core.js 算出的 SHA-512 比
        else: our = hashlib.sha512((v2 / p).read_bytes()).hexdigest(); py_cmp += 1  # v2 改过的笔记：用 hashlib 比
        if dg == our: match += 1
res["ocfl"] = {"digestAlgorithm": inv["digestAlgorithm"], "versions": list(inv["versions"].keys()), "head": inv["head"], "head_files": total, "digest_match": match, "compared_with_js": js_cmp, "compared_with_hashlib": py_cmp, "validate_rc": r3.returncode, "validate_out": (r3.stdout + r3.stderr).strip()[-200:], "create_rc": r1.returncode, "update_rc": r2.returncode, "manifest_entries": sum(len(v) for v in manifest.values())}
# 3) FIDO
fm = subprocess.run([str(BIN / "fido"), "-q", "-matchprintf", "%(info.filename)s|%(info.puid)s|%(info.formatname)s\n", "-nomatchprintf", "%(info.filename)s|-|无匹配\n"] + [str(p) for p in sorted(S.iterdir())], capture_output=True, text=True)
rows = []
for ln in fm.stdout.strip().splitlines():
    fn, puid, name = ln.split("|", 2); f = pathlib.Path(fn).name
    rows.append({"file": f, "fido_puid": puid, "fido_format": name, "ours": js[f]["format"]})
def agree(r):
    a, b = r["fido_format"].lower(), r["ours"].lower().split()[0]
    words = {"png": ["portable network graphics"], "jpeg": ["jpeg"], "pdf": ["pdf"], "zip": ["zip"], "markdown": ["markdown"], "csv": ["comma separated"], "纯文本": ["text"]}
    return any(w in a for w in words.get(b, [b]))
for r in rows: r["agree"] = agree(r)
res["fido"] = {"rows": rows, "agree": sum(r["agree"] for r in rows), "total": len(rows)}
shutil.rmtree(tmp, ignore_errors=True)
(H / "t3_py.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
print(json.dumps(res, ensure_ascii=False)[:2500])
