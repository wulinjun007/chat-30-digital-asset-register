(function () {
  "use strict";
  var DA = window.DA, $ = function (s) { return document.querySelector(s); }, KEY = "da30-register";
  var list = [], editing = -1, fileInfo = null;
  try { list = JSON.parse(localStorage.getItem(KEY) || "[]"); if (!Array.isArray(list)) list = []; } catch (e) { list = []; }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function dl(name, text, type) { var b = new Blob([text], { type: type || "text/plain;charset=utf-8" }); var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function li(ul, items) { ul.innerHTML = ""; items.forEach(function (m) { var e = document.createElement("li"); e.className = m[0]; e.textContent = m[1]; ul.appendChild(e); }); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  var tabs = ["a", "b", "c"];
  function show(k) { tabs.forEach(function (t) { var on = t === k; $("#tab-" + t).setAttribute("aria-selected", on); $("#tab-" + t).tabIndex = on ? 0 : -1; $("#pane-" + t).hidden = !on; }); if (k === "b") renderHealth(); }
  tabs.forEach(function (t, i) { var b = $("#tab-" + t); b.addEventListener("click", function () { show(t); }); b.addEventListener("keydown", function (e) { var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { var n = tabs[(i + d + 3) % 3]; show(n); $("#tab-" + n).focus(); } }); });
  var cat = $("#f-category");
  Object.keys(DA.CATS).forEach(function (k) { var g = document.createElement("optgroup"); g.label = k; DA.CATS[k].forEach(function (s) { var o = document.createElement("option"); o.value = k + "/" + s; o.textContent = k + " / " + s; g.appendChild(o); }); var o2 = document.createElement("option"); o2.value = k; o2.textContent = k + "（不细分）"; g.appendChild(o2); cat.appendChild(g); });
  var F = DA.FIELDS.map(function (f) { return f[0]; });
  function readForm() { var r = {}; F.forEach(function (k) { r[k] = ($("#f-" + k).value || "").trim(); }); r.file = fileInfo ? fileInfo.name : (editing >= 0 ? list[editing].file || "" : ""); return r; }
  function fillForm(r) { F.forEach(function (k) { var el = $("#f-" + k); if (k === "category" && r[k] && !Array.prototype.some.call(el.options, function (o) { return o.value === r[k]; })) { var o = document.createElement("option"); o.value = o.textContent = r[k]; el.appendChild(o); } el.value = r[k] || (k === "importance" ? "中" : ""); }); $("#f-file").textContent = r.file ? "文件：" + r.file : ""; }
  function resetForm() { editing = -1; fileInfo = null; $("#form").reset(); $("#f-importance").value = "中"; $("#f-file").textContent = ""; $("#b-save").textContent = "保存这一条"; }
  $("#form").addEventListener("submit", function (e) {
    e.preventDefault(); var r = readForm(), v = DA.validate(r);
    if (!v.ok) { li($("#f-msg"), v.errors.map(function (x) { return ["warn", x]; }).concat(v.warnings.map(function (x) { return ["note", x]; }))); return; }
    if (DA.normChecksum(r.checksum)) r.checksum = DA.normChecksum(r.checksum);
    var verb = editing >= 0 ? "已更新" : "已保存"; if (editing >= 0) list[editing] = r; else list.push(r);
    persist(); resetForm(); renderList();
    li($("#f-msg"), [["ok", verb + "「" + r.name + "」。"]].concat(v.warnings.map(function (x) { return ["note", "提醒：" + x]; })));
  });
  $("#b-reset").addEventListener("click", function () { resetForm(); li($("#f-msg"), []); });
  $("#b-demo").addEventListener("click", function () { var names = list.map(function (r) { return r.name; }); var add = window.DA_DEMO.filter(function (r) { return names.indexOf(r.name) < 0; }); list = list.concat(JSON.parse(JSON.stringify(add))); persist(); renderList(); li($("#f-msg"), [["ok", "载入了 " + add.length + " 条示例（前 3 条来自对话，后 3 条是构造的）。"]]); });
  /* 本机文件 → SHA-256 + 格式 */
  $("#f-hash").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    if (f.size > 300 * 1024 * 1024) { li($("#f-msg"), [["warn", "文件超过 300 MB，浏览器里算太慢。可以在电脑上用 sha256sum（macOS: shasum -a 256，Windows: certutil -hashfile 文件 SHA256）算好再贴进来。"]]); e.target.value = ""; return; }
    li($("#f-msg"), [["note", "正在本机计算 " + f.name + " 的 SHA-256…"]]);
    var timedOut = false, timer = setTimeout(function () { timedOut = true; li($("#f-msg"), [["warn", "计算超过 20 秒，已停止。可以用命令行算好再贴进来；这条记录不受影响。"]]); }, 20000);
    f.arrayBuffer().then(function (buf) { return Promise.all([DA.digest("SHA-256", buf), DA.sniff(new Uint8Array(buf.slice(0, 1024)), f.name)]); }).then(function (res) {
      if (timedOut) return; clearTimeout(timer);
      fileInfo = { name: f.name }; $("#f-checksum").value = "sha256:" + res[0]; if (!$("#f-format").value) $("#f-format").value = res[1];
      $("#f-file").textContent = "文件：" + f.name; li($("#f-msg"), [["ok", "已算出 SHA-256，格式认作 " + res[1] + "。文件内容没有离开这台设备。"]]);
    }, function () { clearTimeout(timer); li($("#f-msg"), [["warn", "读不了这个文件。"]]); });
  });
  function renderList() {
    var imp = $("#l-imp").value, q = $("#l-q").value.trim(), body = $("#l-body"), n = 0; body.innerHTML = "";
    list.forEach(function (r, i) {
      if (imp && r.importance !== imp) return; if (q && (r.name + r.locations + r.category).indexOf(q) < 0) return; n++;
      var tr = document.createElement("tr"), w = DA.validate(r).warnings.length;
      [r.name, r.category, r.importance, r.locations || "—", r.handover ? "有" : "缺", DA.normChecksum(r.checksum) ? "有" : "—"].forEach(function (v, j) { var td = document.createElement("td"); td.textContent = v; td.setAttribute("data-label", ["名称", "类别", "重要程度", "保存位置", "接管说明", "校验"][j]); if (j === 2) td.className = "lv lv-" + v; if (j === 4 && v === "缺" && (r.importance === "关键" || r.importance === "高")) td.className = "miss"; tr.appendChild(td); });
      var td = document.createElement("td"); td.className = "acts";
      var be = document.createElement("button"); be.type = "button"; be.textContent = "编辑"; be.setAttribute("aria-label", "编辑「" + r.name + "」"); be.addEventListener("click", function () { editing = i; fileInfo = null; fillForm(r); $("#b-save").textContent = "更新这一条"; $("#f-name").focus(); li($("#f-msg"), w ? DA.validate(r).warnings.map(function (x) { return ["note", x]; }) : []); });
      var bd = document.createElement("button"); bd.type = "button"; bd.textContent = "删除"; bd.setAttribute("aria-label", "删除「" + r.name + "」"); bd.addEventListener("click", function () { if (!window.confirm("删除「" + r.name + "」？这只删登记，不会动真实文件。")) return; list.splice(i, 1); if (editing === i) resetForm(); persist(); renderList(); });
      td.appendChild(be); td.appendChild(bd); tr.appendChild(td); body.appendChild(tr);
    });
    $("#l-n").textContent = "共 " + list.length + " 条" + (n !== list.length ? "，显示 " + n + " 条" : "");
    $("#l-empty").hidden = list.length > 0;
    var names = list.map(function (r) { return r.name; }), left = window.DA_DEMO.filter(function (r) { return names.indexOf(r.name) < 0; }).length, bd = $("#b-demo"); bd.disabled = left === 0; bd.textContent = left === 0 ? "示例已载入" : "载入 " + left + " 条示例";
  }
  $("#l-imp").addEventListener("change", renderList); $("#l-q").addEventListener("input", renderList);
  function renderHealth() {
    var h = DA.health(list), t = $("#h-tiles"); t.innerHTML = "";
    [[h.total, "条登记"], [h.high, "条关键 / 高"], [h.handoverPct == null ? "—" : h.handoverPct + "%", "关键 / 高写了接管说明"], [h.twoPlacesPct == null ? "—" : h.twoPlacesPct + "%", "关键 / 高有 ≥2 处保存"], [h.checksummed, "条有 SHA-256"]].forEach(function (x) { var d = document.createElement("div"); d.className = "tile"; var b = document.createElement("b"); b.textContent = x[0]; var s = document.createElement("span"); s.textContent = x[1]; d.appendChild(b); d.appendChild(s); t.appendChild(d); });
    var ol = $("#h-issues"); ol.innerHTML = "";
    if (!h.total) { var e = document.createElement("li"); e.textContent = "还没有登记，先去「登记」页。"; ol.appendChild(e); return; }
    if (!h.issues.length) { var e2 = document.createElement("li"); e2.textContent = "没有发现问题。"; ol.appendChild(e2); }
    var groups = [], at = {};
    h.issues.forEach(function (x) { if (!(x.i in at)) { at[x.i] = groups.length; groups.push({ i: x.i, name: x.name, importance: x.importance, err: false, items: [] }); } var g = groups[at[x.i]]; g.items.push(x.text); if (x.level === "错误") g.err = true; });
    groups.forEach(function (g) { var e = document.createElement("li"); e.className = g.err ? "err" : "tip"; var hd = document.createElement("div"); hd.className = "is-h"; var s = document.createElement("span"); s.textContent = "[" + g.importance + "] " + g.name + "（" + g.items.length + " 项）"; var b = document.createElement("button"); b.type = "button"; b.textContent = "去改"; b.setAttribute("aria-label", "去改「" + g.name + "」"); b.addEventListener("click", function () { editing = g.i; fileInfo = null; fillForm(list[g.i]); $("#b-save").textContent = "更新这一条"; show("a"); $("#f-name").focus(); }); hd.appendChild(s); hd.appendChild(b); e.appendChild(hd); var ul = document.createElement("ul"); g.items.forEach(function (t) { var l = document.createElement("li"); l.textContent = t; ul.appendChild(l); }); e.appendChild(ul); ol.appendChild(e); });
  }
  $("#b-hand").addEventListener("click", function () { dl("handover-" + today() + ".md", DA.handoverMD(list, today()), "text/markdown;charset=utf-8"); });
  $("#b-csv").addEventListener("click", function () { dl("asset-register-" + today() + ".csv", DA.toCSV(list), "text/csv;charset=utf-8"); });
  $("#b-json").addEventListener("click", function () { dl("asset-register-" + today() + ".json", JSON.stringify(list, null, 2), "application/json"); });
  $("#b-manifest").addEventListener("click", function () { var m = DA.manifest(list); if (!m.trim()) { li($("#i-msg"), [["warn", "没有同时带文件名和 SHA-256 的记录，manifest 是空的。先在登记页用「从本机文件算」。"]]); return; } dl("manifest-sha256.txt", m); });
  $("#i-file").addEventListener("change", function (e) { var f = e.target.files[0]; if (!f) return; f.text().then(function (t) { $("#i-text").value = t; li($("#i-msg"), [["note", "已读入 " + f.name + "，点「导入」。"]]); }); });
  $("#b-import").addEventListener("click", function () {
    var t = $("#i-text").value.trim(); if (!t) { li($("#i-msg"), [["warn", "没有内容可导入。"]]); return; }
    var res;
    if (t[0] === "[") { try { var arr = JSON.parse(t); res = { records: [], rejected: [], unknown: [] }; arr.forEach(function (r, k) { var v = DA.validate(r); if (v.ok) res.records.push(r); else res.rejected.push({ line: k + 1, name: r.name || "", errors: v.errors }); }); } catch (e) { li($("#i-msg"), [["warn", "JSON 格式不对：" + e.message]]); return; } }
    else res = DA.parseCSV(t);
    if ($("#i-mode").value === "replace") list = res.records; else list = list.concat(res.records);
    persist(); renderList();
    var m = [["ok", "导入 " + res.records.length + " 条。"]];
    res.rejected.forEach(function (r) { m.push(["warn", "第 " + r.line + " 行「" + r.name + "」没导入：" + r.errors.join("；")]); });
    if (res.unknown.length) m.push(["note", "不认识的列已忽略：" + res.unknown.join("、")]);
    li($("#i-msg"), m);
  });
  renderList();
})();
