# -*- coding: utf-8 -*-
import sys, pathlib, json
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE)); sys.path.insert(0, str(HERE.parent / "_w2930"))
import build as B
from build import E, wrap, img_svg
from _content import *
from _rounds import ROUNDS, VERIFY_EXTRA
WALL, PAPER, INK, MUT, RULE, GOLD, GREEN, OX, NAVY, MUST, BOARD = "#ebe6da", "#faf7f0", "#1f1c17", "#5a5348", "#d6cfbf", "#d9b85c", "#234d3a", "#6e1f22", "#1f2f4d", "#a87b22", "#7a5a3a"
SPINES = [GREEN, OX, NAVY]
SERIF = "Noto Serif CJK SC, Source Han Serif SC, Songti SC, serif"
SANS = "Noto Sans CJK SC, PingFang SC, Microsoft YaHei, sans-serif"
MONO = "DejaVu Sans Mono, Menlo, Consolas, monospace"
def repo_svg(r):
    col = SPINES[(r["rank"] - 1) % 3]
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 300" width="560" height="300" role="img" aria-label="%s">' % E("%s 卡片：总分 %d，%s" % (r["name"], r["score"], r["status"])), '<title>%s</title>' % E(r["name"]),
         '<rect width="560" height="300" fill="%s"/>' % WALL, '<rect x="0" y="286" width="560" height="14" fill="%s"/>' % BOARD,
         '<rect x="16" y="14" width="96" height="272" fill="%s"/>' % col, '<rect x="16" y="40" width="96" height="2" fill="%s"/><rect x="16" y="258" width="96" height="2" fill="%s"/>' % (GOLD, GOLD),
         '<rect x="30" y="196" width="68" height="52" fill="#fff" stroke="%s"/>' % INK,
         '<text x="64" y="216" text-anchor="middle" font-family="%s" font-size="13" fill="%s">DA30</text><text x="64" y="238" text-anchor="middle" font-family="%s" font-size="17" font-weight="700" fill="%s">.%02d</text>' % (MONO, INK, MONO, INK, r["rank"]),
         '<text x="64" y="120" text-anchor="middle" font-family="%s" font-size="44" font-weight="700" fill="%s">%d</text><text x="64" y="144" text-anchor="middle" font-family="%s" font-size="11" fill="%s">总分</text>' % (SERIF, GOLD, r["score"], SANS, GOLD),
         '<rect x="120" y="14" width="424" height="272" fill="%s" stroke="%s"/>' % (PAPER, RULE)]
    o.append('<text x="138" y="52" font-family="%s" font-size="20" font-weight="700" fill="%s">%s</text>' % (SERIF, INK, E(r["name"])))
    o.append('<text x="138" y="74" font-family="%s" font-size="11.5" fill="%s">%s · ★ %s · %s %s</text>' % (MONO, MUT, E(r["status"]), r["stars"], E(r["sha"]), E(r["date"][:10])))
    for i, ln in enumerate(wrap(r["mech"], 26)[:2]): o.append('<text x="138" y="%d" font-family="%s" font-size="15" fill="%s">%s</text>' % (104 + i * 22, SANS, INK, E(ln)))
    for i, ln in enumerate(wrap(r["desc"], 42)[:2]): o.append('<text x="138" y="%d" font-family="%s" font-size="11.5" fill="%s">%s</text>' % (158 + i * 16, SANS, MUT, E(ln)))
    for i, (k, v, mx) in enumerate([("适配", r["fit"], 40), ("协同", r["col"], 30), ("追踪", r["run"], 20), ("维护", r["mt"], 10)]):
        y = 200 + i * 17
        o.append('<text x="138" y="%d" font-family="%s" font-size="11.5" fill="%s">%s</text><rect x="172" y="%d" width="220" height="7" fill="none" stroke="%s"/><rect x="172" y="%d" width="%.1f" height="7" fill="%s"/><text x="400" y="%d" font-family="%s" font-size="11.5" fill="%s">%d/%d</text>' % (y + 8, SANS, MUT, k, y + 1, RULE, y + 1, 220 * v / mx, col, y + 8, MONO, INK, v, mx))
    o.append('<text x="138" y="276" font-family="%s" font-size="10.5" fill="%s">%s</text>' % (SANS, MUT, E(r["lic"][:34])))
    o.append("</svg>"); return "".join(o)
def branch_svg(Bd):
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 430" width="900" height="430" role="img" aria-label="%s"><title>三分支图</title>' % E(BRANCH_ALT), '<rect width="900" height="430" fill="%s"/>' % WALL, '<rect x="0" y="416" width="900" height="14" fill="%s"/>' % BOARD]
    o.append('<rect x="270" y="24" width="360" height="46" fill="%s"/><text x="450" y="53" text-anchor="middle" font-family="%s" font-size="16" font-weight="700" fill="%s">%s</text>' % (INK, SANS, GOLD, E(Bd["start"])))
    for (name, steps, col, x) in [("正常", Bd["normal"], GREEN, 30), ("超时", Bd["timeout"], NAVY, 320), ("人工退回", Bd["manual"], OX, 610)]:
        o.append('<path d="M450 70 C450 96 %d 92 %d 112" fill="none" stroke="%s" stroke-width="2"/>' % (x + 130, x + 130, col))
        o.append('<rect x="%d" y="112" width="260" height="36" fill="%s"/><text x="%d" y="136" text-anchor="middle" font-family="%s" font-size="15" font-weight="700" fill="%s">%s</text>' % (x, col, x + 130, SANS, GOLD, name))
        for i, s in enumerate(steps):
            y = 160 + i * 62; ls = wrap(s, 18)[:2]
            o.append('<rect x="%d" y="%d" width="260" height="48" fill="%s" stroke="%s"/>' % (x, y, PAPER, col))
            for j, ln in enumerate(ls): o.append('<text x="%d" y="%d" text-anchor="middle" font-family="%s" font-size="13.5" fill="%s">%s</text>' % (x + 130, y + (29 if len(ls) == 1 else 21 + j * 17), SANS, INK, E(ln)))
            if i < len(steps) - 1: o.append('<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="%s" stroke-width="1.5"/>' % (x + 130, y + 48, x + 130, y + 62, col))
    o.append("</svg>"); return "".join(o)
_n = [0]
def sec(id_, no, kicker, title, body):
    col = ["green", "ox", "navy"][_n[0] % 3]; _n[0] += 1
    return '<section id="%s" class="book" aria-labelledby="h-%s"><div class="spine sp-%s"><div class="callno" aria-hidden="true">DA30<b>.%s</b></div><div class="sp-t"><span class="kick">%s</span><h2 id="h-%s">%s</h2></div></div><div class="page">%s</div></section>' % (id_, id_, col, no, E(kicker), id_, E(title), body)
def cover(C):
    return ('<header class="cover"><div class="cv-l"><div class="spines" aria-hidden="true"><i class="green"></i><i class="ox"></i><i class="navy"></i><i class="must"></i><i class="green"></i></div>'
            '<p class="kick">对话 30 · 个人数字资产分类标准</p><h1>个人数字资产登记簿</h1><p class="sub">把对话 30 的分类方法和 13 个字段做成一张能用的登记表：保存前拦住密码和密钥，体检出「只有一份副本」「家人不知道怎么拿」这类问题，导出接管清单和可校验的 BagIt 清单。</p>'
            '<div class="kpis"><div><b>13</b><span>个字段</span></div><div><b>6</b><span>个一级类目</span></div><div><b>16</b><span>条对话说法逐条核对</span></div><div><b>19</b><span>个候选仓库</span></div></div></div>'
            '<figure class="cv-r"><img src="media/hero-ai.svg" alt="AI 生成图：书架上一排绿、红、蓝、黄的布面档案盒，贴着空白标签，旁边是两块移动硬盘和一个文件保险箱" width="1200" height="675"><figcaption class="cap">AI 生成 · 页面配图</figcaption></figure></header>')
C = dict(repo=REPO, htitle="个人数字资产登记簿 · 对话 30", desc="对话 30「个人数字资产分类标准」：13 个字段、6 个一级类目的登记表，保存前拦截密码与密钥，体检副本与接管说明，导出接管清单和 BagIt 清单。", style=STYLE, style_desc=STYLE_DESC,
 sec=sec, cover=cover, toolname=TOOLNAME,
 need=dict(experts=EXPERTS, rewrite=REWRITE, claims_note=CLAIMS_NOTE, claims=CLAIMS),
 tiers=TIERS, repo_intro=REPO_INTRO, repo_foot=REPO_FOOT, top3=TOP3, port=PORT, branches=BRANCHES, branch_alt=BRANCH_ALT, fp=FP, actions=ACTIONS,
 tool_intro=TOOL_INTRO, tool_html=(HERE / "_tool.html").read_text(encoding="utf-8"),
 tool_after='<figure class="wide desk"><img src="media/desk-ai.svg" alt="AI 生成图：木桌上一双手在整理冲印的照片，旁边有 U 盘、一张空白的横线登记卡和铅笔" width="1152" height="864" loading="lazy"><figcaption class="cap">AI 生成 · 照片里的人物是生成的，不是真实家庭</figcaption></figure>',
 x100=X100, risks=RISKS, models=MODELS, extra=EXTRA, rounds=ROUNDS, asks=ASKS,
 repo_svg=repo_svg, branch_svg=branch_svg, extra_scripts='<script src="data/demo.js"></script>',
 footer='本站文字与代码由 w2930 为对话 30 制作，MIT 许可。登记工具只在你的浏览器里运行；它是索引，不是法律文件。对话里的说法已逐条标出核对结果，未核对的标「%s」。两张配图为 AI 生成。' % SRC,
 readme_extra="核心代码：lib/core.js；示例：data/demo.js（前 3 条来自对话、后 3 条构造）；t3 样本：trials/samples/（构造的小文件）。",
 license="MIT License\n\nCopyright (c) 2026 wulinjun007\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n")
def load(p):
    f = HERE / p
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
t1, t3, t5, t5l = load("trials/t1_result.json"), load("trials/t3_py.json"), load("trials/t5_result.json"), load("trials/t5_live_result.json")
V = []
if t1: V.append(("t1 核心单元测试（node）", "%d/%d 通过" % (t1["passed"], t1["total"]), "trials/t1_result.json"))
if t3:
    V.append(("t3 bagit-python %s" % t3["versions"]["bagit"], "本站导出的清单与 bagit 生成的逐行%s；bagit 用本站清单校验%s；改动一个文件后%s" % ("一致" if t3["bagit"]["manifest_lines_equal"] else "不一致", "通过" if t3["bagit"]["bag_valid_with_our_manifest"] else "不通过", "能发现" if t3["bagit"]["tamper_detected"] else "没发现"), "trials/t3_py.json"))
    V.append(("t3 ocfl-py %s" % t3["versions"]["ocfl-py"], "%s 两个版本，校验 %s；v2 的 %d 个文件摘要 %d 个一致" % ("、".join(t3["ocfl"]["versions"]), "VALID" if t3["ocfl"]["validate_rc"] == 0 else "失败", t3["ocfl"]["head_files"], t3["ocfl"]["digest_match"]), "trials/t3_py.json"))
    V.append(("t3 fido %s vs 本站格式嗅探" % t3["versions"]["opf-fido"], "%d/%d 一致" % (t3["fido"]["agree"], t3["fido"]["total"]), "trials/t3_py.json"))
if t5: V.append(("t5 页面与工具（本地，Chromium）", "%d/%d 通过" % (t5["passed"], t5["total"]), "trials/t5_result.json"))
if t5l: V.append(("t5 页面与工具（线上地址）", "%d/%d 通过" % (t5l["passed"], t5l["total"]), "trials/t5_live_result.json"))
hc = HERE / "trials/head_check.txt"
if hc.exists(): V.append(("curl -sI 线上全部文件", hc.read_text(encoding="utf-8").strip().splitlines()[-1], "trials/head_check.txt"))
V += VERIFY_EXTRA
C["verify"] = V
C["build_md"] = "- 交互工具「%s」：登记（13 字段表单、保存前拦截敏感内容、从本机文件算 SHA-256 并认格式）、体检（关键 / 高级资产的接管说明、保存处数、格式、校验）、导入导出（CSV / JSON / BagIt manifest / 接管清单）。\n- 视觉风格：%s（%s）。\n- 图片：media/hero-ai.svg、media/desk-ai.svg 为 GenerateImage 生成（AI 生成，已标注），原图压缩后内嵌进 SVG。\n- 发布：main 与 gh-pages 同步，Pages 只从 gh-pages 提供，有 .nojekyll，不用 Actions。" % (TOOLNAME, STYLE, STYLE_DESC)
rows = B.ranked(REPOS, LIC_FIX)
for k, alt in [("hero", "AI 生成图：书架上的布面档案盒和移动硬盘"), ("desk", "AI 生成图：整理照片的双手、U 盘和空白登记卡")]:
    img_svg(HERE / ("media/%s-ai.jpg" % k), HERE / ("media/%s-ai.svg" % k), alt)
B.write_all(C, HERE, rows)
print("ok", len(rows), "repos; V", len(V))
