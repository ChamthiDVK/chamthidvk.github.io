/* Chấm thi DVK-TestPro Mobile - giao diện. Mọi dữ liệu nằm trong trình duyệt của máy này (IndexedDB). */
(function () {
"use strict";
var $ = function (i) { return document.getElementById(i); };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
var ft = function (x) { return String(Math.round(x * 100) / 100).replace(".", ","); };
var NHAN3 = ["-", ",", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

// ------------------------------------------------------------------ KHO DỮ LIỆU (IndexedDB, dự phòng bộ nhớ)
var DB = (function () {
  var db = null, mem = { ky: {}, bai: {}, mau: {} }, dung = false;
  function mo() {
    return new Promise(function (ok) {
      try {
        var rq = indexedDB.open("dvk_mobile", 1);
        rq.onupgradeneeded = function () { var d = rq.result; d.createObjectStore("ky", { keyPath: "id" }); var b = d.createObjectStore("bai", { keyPath: "id" }); b.createIndex("ky", "ky"); d.createObjectStore("mau", { keyPath: "ten" }); };
        rq.onsuccess = function () { db = rq.result; dung = true; ok(true); };
        rq.onerror = function () { ok(false); };
      } catch (e) { ok(false); }
    });
  }
  function tx(st, mode, fn) { return new Promise(function (ok, no) { var t = db.transaction(st, mode), r = fn(t.objectStore(st)); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { no(t.error); }; }); }
  var kho = { luuDuoc: function () { return dung; }, mo: mo,
    tatCa: function (st) { return dung ? tx(st, "readonly", function (s) { return s.getAll(); }) : Promise.resolve(Object.keys(mem[st]).map(function (k) { return mem[st][k]; })); },
    baiCua: function (ky) { return dung ? tx("bai", "readonly", function (s) { return s.index("ky").getAll(ky); }) : Promise.resolve(Object.keys(mem.bai).map(function (k) { return mem.bai[k]; }).filter(function (b) { return b.ky === ky; })); },
    ghi: function (st, o) { if (!dung) { mem[st][o.id || o.ten] = o; return Promise.resolve(); } return tx(st, "readwrite", function (s) { return s.put(o); }); },
    xoa: function (st, k) { if (!dung) { delete mem[st][k]; return Promise.resolve(); } return tx(st, "readwrite", function (s) { return s.delete(k); }); },
    xoaBaiCua: function (ky) { return kho.baiCua(ky).then(function (ds) { return Promise.all(ds.map(function (b) { return kho.xoa("bai", b.id); })); }); } };
  return kho;
})();
function moiId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

// ------------------------------------------------------------------ TRẠNG THÁI
var S = { kys: [], ky: null, bai: [], mauUser: {}, tab: "t-ky", cacheMau: {} };
function tatCaMau() { var o = {}; Object.keys(window.DVK_MAU).forEach(function (k) { o[k] = window.DVK_MAU[k]; }); Object.keys(S.mauUser).forEach(function (k) { o[k] = S.mauUser[k]; }); return o; }
function mauChuan(ten) { var t = tatCaMau(); if (!t[ten]) return null; var c = S.cacheMau; if (!c[ten] || c[ten].src !== t[ten]) c[ten] = { src: t[ten], mau: DVK.chuanHoaMau(t[ten], ten) }; return c[ten].mau; }
function kyMoi(ten) { return { id: moiId(), ten: ten, tao: Date.now(), mau: Object.keys(window.DVK_MAU)[0], tuNhan: true, bang: {}, nhom: {}, ds: {}, d: { p1: 0.25, p2: 1, p3: 0.5 }, nhay: 1 }; }
function luuKy() { return DB.ghi("ky", S.ky); }
function mauKy() { return mauChuan(S.ky.mau) || mauChuan(Object.keys(window.DVK_MAU)[0]); }
function tomTatMau(m) { return (m.sbd ? m.sbd.cols + " cột SBD, " : "") + (m.md ? m.md.cols + " cột mã đề, " : "") + m.p1.reduce(function (a, k) { return a + k.rows; }, 0) + " câu P1, " + m.p2.length + " câu P2, " + m.p3.length + " câu P3"; }
function monCua(md) { var n = S.ky.nhom; for (var k in n) if (n[k].indexOf(md) >= 0) return k; return ""; }

// ------------------------------------------------------------------ TIỆN ÍCH GIAO DIỆN
function toast(t) { var e = document.createElement("div"); e.textContent = t; e.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;z-index:50;max-width:90%;text-align:center;font-size:15px"; document.body.appendChild(e); setTimeout(function () { e.remove(); }, 2600); }
function chonFile(accept) { return new Promise(function (ok) { var f = $("fileAny"); f.accept = accept || ""; f.value = ""; f.onchange = function () { ok(f.files[0] || null); }; f.click(); }); }
function docBuf(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsArrayBuffer(f); }); }
function docChu(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsText(f); }); }
function taiXuong(ten, data, mime) { var b = data instanceof Blob ? data : new Blob([data], { type: mime }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = ten; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(a.href); }, 1500); }
var sheetDong = null;
function moSheet(tieuDe, html, bar, onClose) { $("sheetTitle").textContent = tieuDe; $("sheetBody").innerHTML = html; $("sheetBar").innerHTML = bar || ""; $("sheet").classList.add("on"); sheetDong = onClose || null; }
function dongSheet() { $("sheet").classList.remove("on"); var f = sheetDong; sheetDong = null; if (f) f(); }
$("sheetBack").onclick = function () { dongSheet(); };

document.querySelectorAll("nav button").forEach(function (b) { b.onclick = function () { chuyenTab(b.dataset.t); }; });
function chuyenTab(t) {
  S.tab = t;
  document.querySelectorAll("nav button").forEach(function (x) { x.classList.toggle("on", x.dataset.t === t); });
  document.querySelectorAll(".tab").forEach(function (x) { x.classList.toggle("on", x.id === t); });
  if (t !== "t-cham") dungCam(); else { $("camHint").innerHTML = S.ky ? "<b>Đưa 4 ô vuông đen ở 4 góc phiếu vào khung.</b><br>Đủ 4 ô và giữ yên khoảng 1 giây thì tự chụp và chấm." : ""; }
  if (t === "t-ky") veKy(); if (t === "t-bai") veBai(); if (t === "t-xuat") veXuat();
}
function capNhatDau() { $("hKy").textContent = S.ky ? S.ky.ten : ""; $("soBai").textContent = S.bai.length ? "(" + S.bai.length + ")" : ""; }

// ------------------------------------------------------------------ TAB KỲ THI
function veKy() {
  var k = S.ky, m = mauKy(), nMd = Object.keys(k.bang).length, nTs = Object.keys(k.ds).length, nNhom = Object.keys(k.nhom).length, tm = Object.keys(tatCaMau());
  var h = '<div class="pad">';
  h += '<div class="card"><label class="f" style="margin-top:0">Kỳ thi đang dùng</label><select id="selKy">' + S.kys.map(function (x) { return '<option value="' + x.id + '"' + (x.id === k.id ? " selected" : "") + ">" + esc(x.ten) + "</option>"; }).join("") + '</select>' +
    '<div class="row"><button class="b gh sm" id="kyMoi">+ Kỳ thi mới</button><button class="b gh sm" id="kyDoi">Đổi tên</button><button class="b gh sm" id="kyXoa">Xóa</button></div></div>';
  h += '<div class="card"><h3><span class="n">1</span>Mẫu phiếu<span class="st ok">✓ ' + esc(k.mau) + '</span></h3><select id="selMau">' + tm.map(function (x) { return '<option' + (x === k.mau ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + '</select>' +
    '<p class="mu" style="margin:6px 0 0">' + esc(tomTatMau(m)) + (m.neo ? "" : ". Mẫu này KHÔNG có ô đen định vị.") + '</p>' +
    '<label class="chk"><input type="checkbox" id="chkTuNhan"' + (k.tuNhan ? " checked" : "") + '> Tự nhận mẫu phiếu khi chấm (phòng khi chụp nhầm loại phiếu)</label>' +
    '<div class="row"><button class="b gh" id="mauNap">Nạp thêm mẫu (.json từ bản Windows)</button></div></div>';
  h += '<div class="card"><h3><span class="n">2</span>Đáp án<span class="st' + (nMd ? " ok" : "") + '">' + (nMd ? "✓ " + nMd + " mã đề" : "Chưa có") + '</span></h3>' +
    '<div class="row"><button class="b" id="daExcel">Nạp file Excel đáp án</button><button class="b gh" id="daTay">Nhập / sửa tay</button></div>' +
    (nMd ? '<div class="mu" style="margin-top:8px">' + (nNhom ? nNhom + " nhóm đề. " : "") + 'Bấm một mã đề để xem/sửa:</div><div class="chips">' + Object.keys(k.bang).slice(0, 80).map(function (md) { return '<button class="chip" data-md="' + esc(md) + '">' + esc(md) + "</button>"; }).join("") + (nMd > 80 ? '<span class="mu">… và ' + (nMd - 80) + " mã đề nữa</span>" : "") + "</div>" : '<p class="mu" style="margin:8px 0 0">Dùng đúng file Excel đáp án của bản Windows, hoặc nhập tay từng mã đề.</p>') + "</div>";
  h += '<div class="card"><h3><span class="n">3</span>Danh sách thí sinh<span class="st' + (nTs ? " ok" : "") + '">' + (nTs ? "✓ " + nTs + " thí sinh" : "Không bắt buộc") + '</span></h3>' +
    '<div class="row"><button class="b" id="tsExcel">Nạp file Excel danh sách</button><button class="b gh" id="tsDan">Dán danh sách</button></div>' + (nTs ? '<div class="row"><button class="b gh sm" id="tsXoa">Xóa danh sách</button></div>' : "") + "</div>";
  h += '<div class="card"><h3><span class="n">4</span>Tinh chỉnh chấm</h3><label class="f" style="margin-top:0">Độ nhạy khi tô <span class="mu" style="font-weight:400">(1 = chuẩn; tăng nếu vết tẩy mờ bị tính là tô)</span></label><input type="number" step="0.1" min="0.5" max="3" id="nhay" value="' + k.nhay + '"></div>';
  h += '<p class="mu">Dữ liệu chỉ lưu trong trình duyệt của máy này' + (DB.luuDuoc() ? "" : " (<b>máy không cho lưu lâu dài - dữ liệu sẽ mất khi đóng trang!</b>)") + '. Hãy vào tab "Xuất" để lấy bảng điểm và sao lưu.</p></div>';
  $("t-ky").innerHTML = h;
  $("selKy").onchange = function () { chonKy(this.value); };
  $("kyMoi").onclick = function () { var t = prompt("Tên kỳ thi mới:", "Kỳ thi " + (S.kys.length + 1)); if (!t) return; var n = kyMoi(t.trim()); S.kys.push(n); luuKyMoi(n); };
  $("kyDoi").onclick = function () { var t = prompt("Tên kỳ thi:", k.ten); if (t && t.trim()) { k.ten = t.trim(); luuKy(); capNhatDau(); veKy(); } };
  $("kyXoa").onclick = function () { if (!confirm('Xóa kỳ thi "' + k.ten + '" và TOÀN BỘ ' + S.bai.length + " bài đã chấm? Không khôi phục được.")) return;
    DB.xoaBaiCua(k.id).then(function () { return DB.xoa("ky", k.id); }).then(function () { S.kys = S.kys.filter(function (x) { return x.id !== k.id; }); if (!S.kys.length) { var n = kyMoi("Kỳ thi 1"); S.kys.push(n); return DB.ghi("ky", n).then(function () { return chonKy(n.id); }); } return chonKy(S.kys[0].id); }); };
  $("selMau").onchange = function () { k.mau = this.value; luuKy(); veKy(); };
  $("chkTuNhan").onchange = function () { k.tuNhan = this.checked; luuKy(); };
  $("mauNap").onclick = function () { chonFile(".json,application/json").then(function (f) { if (!f) return; return docChu(f).then(function (t) { var j = JSON.parse(t); DVK.chuanHoaMau(j, "x"); if (!j._meta && !j.SBD && !j.P1_C1) throw new Error("x"); var ten = f.name.replace(/\.json$/i, ""); S.mauUser[ten] = j; k.mau = ten; return DB.ghi("mau", { ten: ten, json: j }).then(luuKy).then(function () { toast("Đã nạp mẫu " + ten); veKy(); }); }).catch(function () { alert("File mẫu không đọc được. Hãy dùng file .json trong thư mục MauPhieu của bản Windows."); }); }); };
  $("daExcel").onclick = function () { chonFile(".xlsx").then(function (f) { if (!f) return; toast("Đang đọc…"); return docBuf(f).then(DVKXlsx.docXlsx).then(function (sh) { var r = DVKData.docDapAnExcel(sh); var n = Object.keys(r.bang).length; if (!n) { alert("Không thấy bảng đáp án hợp lệ (cần dòng tiêu đề 'Câu hỏi' ... 'Điểm')."); return; } k.bang = r.bang; k.nhom = r.nhom; return luuKy().then(function () { toast("Đã nạp " + n + " mã đề"); veKy(); }); }).catch(function (e) { alert("Không đọc được file Excel: " + e.message); }); }); };
  $("daTay").onclick = function () { suaDapAn(Object.keys(k.bang)[0] || ""); };
  Array.prototype.forEach.call(document.querySelectorAll("[data-md]"), function (b) { b.onclick = function () { suaDapAn(b.dataset.md); }; });
  $("tsExcel").onclick = function () { chonFile(".xlsx").then(function (f) { if (!f) return; return docBuf(f).then(DVKXlsx.docXlsx).then(function (sh) { var d = DVKData.docDanhSach(sh), n = Object.keys(d).length; if (!n) { alert("Không thấy cột 'Số báo danh' trong file."); return; } k.ds = d; return luuKy().then(function () { toast("Đã nạp " + n + " thí sinh"); veKy(); }); }).catch(function (e) { alert("Không đọc được file Excel: " + e.message); }); }); };
  $("tsDan").onclick = function () { moSheet("Dán danh sách thí sinh", '<div class="card"><p class="mu" style="margin-top:0">Mỗi dòng một thí sinh: <b>SBD, Họ tên, Lớp</b> (ngăn bằng dấu phẩy, chấm phẩy hoặc Tab). Có thể dán trực tiếp từ Excel.</p><textarea id="txtDS" style="min-height:240px" placeholder="00115001, Nguyễn Văn A, 11a5"></textarea></div>', '<button class="b ok" id="dsOk">Lưu danh sách</button>');
    $("dsOk").onclick = function () { var d = DVKData.docDanhSachChu($("txtDS").value); if (!Object.keys(d).length) { alert("Chưa có dòng nào hợp lệ."); return; } Object.keys(d).forEach(function (s) { k.ds[s] = d[s]; }); luuKy().then(function () { dongSheet(); toast("Đã lưu " + Object.keys(d).length + " thí sinh"); veKy(); }); }; };
  if ($("tsXoa")) $("tsXoa").onclick = function () { if (confirm("Xóa danh sách thí sinh?")) { k.ds = {}; luuKy().then(veKy); } };
  $("nhay").onchange = function () { k.nhay = +this.value || 1; DVK.datHeSoNguong(k.nhay); luuKy(); };
}
function luuKyMoi(n) { return DB.ghi("ky", n).then(function () { return chonKy(n.id); }); }
function chonKy(id) {
  var k = S.kys.filter(function (x) { return x.id === id; })[0]; if (!k) return Promise.resolve();
  S.ky = k; try { localStorage.setItem("dvk_ky", id); } catch (e) {} DVK.datHeSoNguong(k.nhay);
  return DB.baiCua(id).then(function (b) { S.bai = b.sort(function (a, c) { return a.t - c.t; }); capNhatDau(); chuyenTab(S.tab === "t-cham" ? "t-ky" : S.tab); });
}

// ------------------------------------------------------------------ SỬA ĐÁP ÁN TAY
function suaDapAn(mdHienTai) {
  var k = S.ky, m = mauKy(), bang = JSON.parse(JSON.stringify(k.bang)), md = mdHienTai || "", d = Object.assign({}, k.d);
  var keys1 = [], p2 = m.p2.map(function (x) { return x; }), p3 = m.p3;
  m.p1.forEach(function (b) { for (var r = 0; r < b.rows; r++) keys1.push(b.q0 + r); });
  function cur() { return bang[md] || (bang[md] = {}); }
  function ve() {
    var b = cur(), h = '<div class="card"><label class="f" style="margin-top:0">Mã đề</label><div class="row" style="margin-top:0"><select id="eMd" style="flex:2">' + Object.keys(bang).map(function (x) { return "<option" + (x === md ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + '</select><button class="b gh sm" id="eMoi">+ Mã đề mới</button><button class="b rd sm" id="eXoa">Xóa mã đề</button></div>' +
      '<label class="f">Điểm mỗi câu khi nhập tay</label><div class="row" style="margin-top:0"><input type="number" step="0.01" id="eD1" value="' + d.p1 + '"><input type="number" step="0.01" id="eD2" value="' + d.p2 + '"><input type="number" step="0.01" id="eD3" value="' + d.p3 + '"></div><div class="mu">Phần I · Phần II · Phần III (câu Phần II tính theo bậc 0,1 / 0,25 / 0,5 / 1)</div></div>';
    if (!md) { h += '<div class="empty">Bấm "+ Mã đề mới" để bắt đầu.</div>'; $("sheetBody").innerHTML = h; gan(); return; }
    h += '<div class="sep">PHẦN I - chọn A/B/C/D (bấm lại để bỏ)</div><div class="card" style="padding:4px 10px">';
    keys1.forEach(function (q) { var v = (b[q] || [""])[0]; h += '<div class="q"><span>Câu ' + q + "</span>" + ["A", "B", "C", "D"].map(function (c) { return '<button data-k="' + q + '" data-v="' + c + '" class="' + (v === c ? "on" : "") + '">' + c + "</button>"; }).join("") + "</div>"; });
    h += "</div>";
    if (p2.length) { h += '<div class="sep">PHẦN II - Đúng / Sai từng ý</div><div class="card" style="padding:4px 10px">';
      p2.forEach(function (x) { var v = (b[x.key] || [""])[0] || ""; h += '<div class="q"><span>Câu ' + x.n + "</span>"; for (var i = 0; i < x.soY; i++) h += '<div class="y"><em>' + "abcdefghijklmnopqrstuvwxyz"[i] + '</em><button data-p2="' + x.key + '" data-i="' + i + '" data-v="Đ" class="' + (v[i] === "Đ" ? "dg" : "") + '">Đ</button><button data-p2="' + x.key + '" data-i="' + i + '" data-v="S" class="' + (v[i] === "S" ? "on" : "") + '">S</button></div>'; h += "</div>"; });
      h += "</div>"; }
    if (p3.length) { h += '<div class="sep">PHẦN III - đáp số (nhiều đáp án chấp nhận: ngăn bằng |)</div><div class="card" style="padding:4px 10px">';
      p3.forEach(function (x) { h += '<div class="q"><span>Câu ' + x.n + '</span><input type="text" inputmode="text" data-p3="' + x.key + '" value="' + esc((b[x.key] || [""])[0]) + '" placeholder="vd 4,95 hoặc 9,3|9,33"></div>'; });
      h += "</div>"; }
    $("sheetBody").innerHTML = h; gan();
  }
  function gan() {
    var B = $("sheetBody");
    var s = B.querySelector("#eMd"); if (s) s.onchange = function () { md = this.value; ve(); };
    var mo = B.querySelector("#eMoi"); if (mo) mo.onclick = function () { var t = prompt("Mã đề (vd 0104):", ""); if (!t || !t.trim()) return; md = t.trim(); cur(); ve(); };
    var xo = B.querySelector("#eXoa"); if (xo) xo.onclick = function () { if (md && confirm("Xóa mã đề " + md + "?")) { delete bang[md]; md = Object.keys(bang)[0] || ""; ve(); } };
    ["eD1", "eD2", "eD3"].forEach(function (id, i) { var e = B.querySelector("#" + id); if (e) e.onchange = function () { d[["p1", "p2", "p3"][i]] = +this.value || 0; }; });
    Array.prototype.forEach.call(B.querySelectorAll("button[data-k]"), function (e) { e.onclick = function () { var q = e.dataset.k, b = cur(); if (b[q] && b[q][0] === e.dataset.v) delete b[q]; else b[q] = [e.dataset.v, d.p1, null]; Array.prototype.forEach.call(B.querySelectorAll('button[data-k="' + q + '"]'), function (x) { x.classList.toggle("on", b[q] && x.dataset.v === b[q][0]); }); }; });
    Array.prototype.forEach.call(B.querySelectorAll("button[data-p2]"), function (e) { e.onclick = function () { var key = e.dataset.p2, b = cur(), x = m.p2.filter(function (z) { return z.key === key; })[0], v = ((b[key] || [""])[0] || "").split(""); while (v.length < x.soY) v.push("_"); var i = +e.dataset.i; v[i] = v[i] === e.dataset.v ? "_" : e.dataset.v; var s2 = v.join(""); if (/^_*$/.test(s2)) delete b[key]; else b[key] = [s2, d.p2, null];
      Array.prototype.forEach.call(B.querySelectorAll('button[data-p2="' + key + '"]'), function (z) { var on = v[+z.dataset.i] === z.dataset.v; z.classList.toggle(z.dataset.v === "S" ? "on" : "dg", on); }); }; });
    Array.prototype.forEach.call(B.querySelectorAll("input[data-p3]"), function (e) { e.onchange = function () { var b = cur(), v = e.value.trim().toUpperCase().replace(/\./g, ","); if (v) b[e.dataset.p3] = [v, d.p3, null]; else delete b[e.dataset.p3]; }; });
  }
  moSheet("Đáp án (nhập tay)", "", '<button class="b gh" id="eDan">Dán dạng chữ</button><button class="b ok" id="eLuu">Lưu đáp án</button>');
  ve();
  $("eLuu").onclick = function () { Object.keys(bang).forEach(function (x) { if (!Object.keys(bang[x]).length) delete bang[x]; }); k.bang = bang; k.d = d; luuKy().then(function () { dongSheet(); toast("Đã lưu đáp án"); veKy(); }); };
  $("eDan").onclick = function () { var t = prompt("Dán đáp án dạng:\nMD 0104\nP1: ABCD...\nP2: ĐSSĐ SĐSĐ ...\nP3: 4,95; 18; 9,3|9,33", ""); if (t) { var r = DVK.docDapAn(t, d); Object.keys(r).forEach(function (x) { bang[x] = r[x]; }); if (!md) md = Object.keys(r)[0] || ""; ve(); } };
}

// ------------------------------------------------------------------ CAMERA
var stream = null, vid = $("vid"), ov = $("ov"), octx = ov.getContext("2d"), work = $("work"), wctx = work.getContext("2d", { willReadFrequently: true });
var vong = null, truoc = null, yenN = 0, tuChup = true, dangCham = false;
function msg(t, good) { var e = $("camMsg"); e.textContent = t; e.className = good ? "good" : ""; }
$("btnStart").onclick = function () {
  if (!S.ky) return;
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then(function (s) {
    stream = s; vid.srcObject = s; return vid.play();
  }).then(function () { $("camStart").style.display = "none"; $("camBar").style.display = "flex"; msg("Đưa 4 ô vuông đen vào khung"); yenN = 0; truoc = null; vong = setInterval(quet, 280); })
    .catch(function (e) { msg("Không mở được camera (" + (e && e.name || "lỗi") + "). Hãy cho phép camera hoặc dùng \"Chọn ảnh\"."); });
};
function dungCam() { if (vong) { clearInterval(vong); vong = null; } if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } $("camStart").style.display = "flex"; $("camBar").style.display = "none"; octx.clearRect(0, 0, ov.width, ov.height); }
$("btnAuto").onclick = function () { tuChup = !tuChup; this.textContent = "Tự chụp: " + (tuChup ? "Bật" : "Tắt"); };
$("btnShot").onclick = function () { chup(); };
$("btnPick").onclick = $("btnPick0").onclick = function () { $("filePick").click(); };
$("filePick").onchange = function () { var f = this.files[0]; this.value = ""; if (!f) return;
  var u = URL.createObjectURL(f), im = new Image(); im.onload = function () { var c = document.createElement("canvas"), k = Math.min(1, 3000 / Math.max(im.width, im.height)); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); chamTuCanvas(c); }; im.onerror = function () { alert("Không đọc được ảnh."); }; im.src = u; };
function veKhung(vw, vh, pts, tiLe) {
  var W = ov.clientWidth, H = ov.clientHeight; if (ov.width !== W * 2 || ov.height !== H * 2) { ov.width = W * 2; ov.height = H * 2; }
  var c = octx; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, W, H);
  var s = Math.max(W / vw, H / vh), ox = (W - vw * s) / 2, oy = (H - vh * s) / 2, gw, gh;
  if (W / H > tiLe) { gh = H * 0.74; gw = gh * tiLe; } else { gw = W * 0.9; gh = gw / tiLe; } if (gw > W * 0.94) { gw = W * 0.94; gh = gw / tiLe; }
  var x0 = (W - gw) / 2, y0 = (H - gh) / 2 - 10, Z = Math.max(24, Math.min(W, H) * 0.09);
  c.lineWidth = 3; c.strokeStyle = pts ? "rgba(34,197,94,.95)" : "rgba(255,255,255,.9)";
  [[x0, y0, 1, 1], [x0 + gw, y0, -1, 1], [x0 + gw, y0 + gh, -1, -1], [x0, y0 + gh, 1, -1]].forEach(function (q) { c.strokeRect(Math.min(q[0], q[0] + q[2] * Z), Math.min(q[1], q[1] + q[3] * Z), Z, Z); });
  if (pts) { c.fillStyle = "rgba(34,197,94,.2)"; c.beginPath(); pts.forEach(function (p, i) { var X = p[0] * s + ox, Y = p[1] * s + oy; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); c.fill(); c.stroke(); pts.forEach(function (p) { c.beginPath(); c.arc(p[0] * s + ox, p[1] * s + oy, 9, 0, 6.3); c.stroke(); }); }
}
function quet() {
  if (dangCham || !vid.videoWidth || !S.ky) return;
  var vw = vid.videoWidth, vh = vid.videoHeight, k = Math.min(1, 640 / Math.max(vw, vh)), m = mauKy();
  work.width = Math.round(vw * k); work.height = Math.round(vh * k); wctx.drawImage(vid, 0, 0, work.width, work.height);
  var id = wctx.getImageData(0, 0, work.width, work.height), g = DVK.rgbaToGray(id.data, work.width, work.height), pts = null;
  if (S.ky.tuNhan) { var names = Object.keys(tatCaMau()), ds = names.map(mauChuan), r = DVK.timBonNeoDs(g, work.width, work.height, ds, 640, names.indexOf(S.ky.mau)); if (r) pts = r.pts; }
  else { var r2 = DVK.timBonNeo(g, work.width, work.height, m, { canh: 640 }); if (r2 && r2.pts) pts = r2.pts; }
  if (pts) pts = pts.map(function (p) { return [p[0] / k, p[1] / k]; });
  veKhung(vw, vh, pts, m.neo ? DVK._t.tiLeKhungNeo(m) : 0.7);
  if (!pts) { yenN = 0; truoc = null; msg("Chưa thấy đủ 4 ô đen — đưa phiếu vào khung"); return; }
  var yen = false; if (truoc) { var mx = 0; for (var i = 0; i < 4; i++) mx = Math.max(mx, Math.hypot(pts[i][0] - truoc[i][0], pts[i][1] - truoc[i][1])); yen = mx < Math.max(vw, vh) * 0.012; }
  truoc = pts; yenN = yen ? yenN + 1 : 0;
  if (yenN >= 3) { msg("Giữ yên… đang chụp", true); if (tuChup && yenN >= 4) chup(); } else msg("Đã thấy 4 ô đen — giữ yên máy", true);
}
function chup() { if (!vid.videoWidth) return; var c = document.createElement("canvas"); c.width = vid.videoWidth; c.height = vid.videoHeight; c.getContext("2d").drawImage(vid, 0, 0); if (navigator.vibrate) navigator.vibrate(60); chamTuCanvas(c); }

// ------------------------------------------------------------------ CHẤM MỘT ẢNH
function nenCrop(m) { var fy0 = 0, fy1 = 2260; if (m.neo && m.neo.trang) { var ys = m.neo.dst.map(function (p) { return p[1]; }); fy0 = Math.max(0, Math.min.apply(null, ys) - 120); fy1 = Math.min(2260, Math.max.apply(null, ys) + 140); } return [Math.round(fy0), Math.round(fy1)]; }
function warpedToBlob(g, fy0, fy1) {
  return new Promise(function (ok) {
    var S2 = 0.55, w = Math.round(1600 * S2), h = Math.round((fy1 - fy0) * S2), c = document.createElement("canvas"); c.width = w; c.height = h;
    var x = c.getContext("2d"), im = x.createImageData(w, h);
    for (var y = 0; y < h; y++) for (var xx = 0; xx < w; xx++) { var v = g[(fy0 + Math.round(y / S2)) * 1600 + Math.round(xx / S2)], q = (y * w + xx) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = v; im.data[q + 3] = 255; }
    x.putImageData(im, 0, 0); c.toBlob(function (b) { ok(b); }, "image/jpeg", 0.82);
  });
}
function chamTuCanvas(c) {
  dangCham = true; msg("Đang chấm…", true);
  setTimeout(function () {
    var id = c.getContext("2d").getImageData(0, 0, c.width, c.height), g = DVK.rgbaToGray(id.data, c.width, c.height), names = Object.keys(tatCaMau()), kq;
    if (S.ky.tuNhan) { var dsm = names.map(mauChuan), a = DVK.chamTuDong(g, c.width, c.height, dsm, names.indexOf(S.ky.mau)); kq = a && { ten: names[a.i], r: a.r }; }
    else { var m = mauKy(), r0 = DVK.chamAnh(g, c.width, c.height, m, {}); kq = r0.ok ? { ten: S.ky.mau, r: r0 } : { fail: r0.thongBao }; }
    if (!kq || !kq.r || !kq.r.ok) { dangCham = false; yenN = 0; truoc = null; var t = (kq && kq.fail) || "Không thấy đủ 4 ô đen ở 4 góc. Hãy chụp lại, thấy rõ cả 4 ô đen."; msg(t); if (!stream) alert(t); return; }
    var r = kq.r, m2 = mauChuan(kq.ten), cr = nenCrop(m2), kk = r.kq, cells = {};
    Object.keys(kk.cells).forEach(function (key) { var a = kk.cells[key], mm = {}; Object.keys(a.cells).forEach(function (rc) { mm[rc] = [Math.round(a.cells[rc].cx), Math.round(a.cells[rc].cy)]; }); cells[key] = { r: a.r, c: mm }; });
    var rec = { id: moiId(), ky: S.ky.id, t: Date.now(), mau: kq.ten, sbd: kk.sbd, md: kk.md, ts: kk.ts, cells: cells, fy0: cr[0], fy1: cr[1], khop: kk.khopLuoi,
      l0: kk.loi.slice(), trong: kk.dsTrong, trung: kk.dsTrung, nhay: kk.bo.filter(function (x) { return x.indexOf("nhảy") >= 0; }), sua: {} };
    warpedToBlob(r.warped, cr[0], cr[1]).then(function (b) { rec.anh = b; moBai(rec, true); });
  }, 40);
}

// ------------------------------------------------------------------ TÍNH ĐIỂM + CẢNH BÁO CHO MỘT BÀI
function tinhBai(rec) {
  var m = mauChuan(rec.mau) || mauKy(), bang = S.ky.bang[rec.md] || null, o = { bang: bang, d: null, loi: [] };
  if (bang) o.d = DVK.chamDiem(rec.ts, bang, m);
  if (rec.khop < 0.5) o.loi.push("Khung phiếu có vẻ lệch — nên chụp lại");
  rec.l0.forEach(function (l) { if (/SBD/.test(l) && rec.sua.SBD) return; if (/Mã đề/.test(l) && rec.sua.MD) return; o.loi.push(l); });
  function goc(k) { return /^P[23]_\d+/.test(k) ? /^P[23]_\d+/.exec(k)[0] : k; }
  var kg = function (k) { return !rec.sua[goc(k)] && (!bang || bang[goc(k)]); };
  var tr = rec.trung.filter(kg), bo = rec.trong.filter(kg);
  if (tr.length) o.loi.push("Tô trùng: " + tr.join(", "));
  rec.nhay.forEach(function (x) { var k = x.replace("Tô nhảy cột ", ""); if (!rec.sua[k]) o.loi.push(x); });
  if (bo.length) o.loi.push("Bỏ trống: " + bo.join(", "));
  if (!rec.md && m.md) o.loi.push("Không đọc được mã đề");
  else if (rec.md && Object.keys(S.ky.bang).length && !bang) o.loi.push("Mã đề " + rec.md + " chưa có đáp án");
  if (Object.keys(S.ky.ds).length && rec.sbd && !S.ky.ds[rec.sbd]) o.loi.push("SBD " + rec.sbd + " không có trong danh sách");
  return o;
}
function dem(o) { if (!o.bang) return null; var r = { n1: 0, t1: 0, n2: 0, t2: 0, n3: 0, t3: 0 }; Object.keys(o.bang).forEach(function (q) { var p = q.indexOf("P2_") === 0 ? 2 : q.indexOf("P3_") === 0 ? 3 : 1; r["t" + p]++; if (o.d.dung[q]) r["n" + p]++; }); return r; }

// ------------------------------------------------------------------ VẼ KẾT QUẢ LÊN ẢNH
function veLenAnh(cv, bmp, rec) {
  var m = mauChuan(rec.mau) || mauKy(), o = tinhBai(rec), key = o.bang, S1 = bmp.width / 1600;
  cv.width = bmp.width; cv.height = bmp.height; var c = cv.getContext("2d"); c.drawImage(bmp, 0, 0);
  function cel(k, r, col) { var a = rec.cells[k]; return a && a.c[r + "," + col]; }
  function vong(k, r, col, mau, lw, ghost) { var p = cel(k, r, col); if (!p) return; var rad = ((rec.cells[k].r || 12) * 1.25) * S1; c.strokeStyle = mau; c.lineWidth = (lw || 3) * (S1 > 0.5 ? 1 : 1); c.beginPath(); c.arc(p[0] * S1, (p[1] - rec.fy0) * S1, rad, 0, 6.3); c.stroke(); }
  String(rec.sbd || "").split("").forEach(function (ch, i) { if (/\d/.test(ch)) vong("SBD", +ch, i, "#2563eb"); });
  String(rec.md || "").split("").forEach(function (ch, i) { if (/\d/.test(ch)) vong("MA_DE", +ch, i, "#2563eb"); });
  m.p1.forEach(function (k) { for (var r = 0; r < k.rows; r++) { var q = String(k.q0 + r), v = rec.ts[q] || "", i = v.length === 1 ? "ABCD".indexOf(v) : -1, ans = key && key[q] && key[q][0];
    if (i >= 0) vong(k.key, r, i, !key || !key[q] ? "#2563eb" : (o.d.dung[q] ? "#16a34a" : "#dc2626"));
    if (v === "X") vong(k.key, r, 0, "#f97316", 2);
    if (key && key[q] && !o.d.dung[q] && ans && ans !== "*") ans.split(/[\/|]/).forEach(function (z) { var j = "ABCD".indexOf(z.trim()); if (j >= 0) vong(k.key, r, j, "#eab308", 2.5); }); } });
  m.p2.forEach(function (k) { var v = rec.ts[k.key] || "", ans = key && key[k.key] && key[k.key][0]; for (var r = 0; r < k.soY; r++) { var ch = v[r], i = "ĐS".indexOf(ch), ok = ans && (ans[r] === "*" || ans[r] === ch);
    if (i >= 0) vong(k.key, r, i, !ans ? "#2563eb" : (ok ? "#16a34a" : "#dc2626")); if (ans && ans[r] && ans[r] !== "*" && !ok) { var j = "ĐS".indexOf(ans[r]); if (j >= 0) vong(k.key, r, j, "#eab308", 2.5); } } });
  m.p3.forEach(function (k) { var v = rec.ts[k.key] || ""; for (var col = 0; col < v.length; col++) { var r = NHAN3.indexOf(v[col]); if (r >= 0) vong(k.key, r, col, !key || !key[k.key] ? "#2563eb" : (o.d.dung[k.key] ? "#16a34a" : "#dc2626")); } });
}

// ------------------------------------------------------------------ MÀN HÌNH XEM / SỬA BÀI
function moBai(rec, moi) {
  var bmp = null, daLuu = !moi;
  createImageBitmap(rec.anh).then(function (b) { bmp = b; ve(); });
  function luuDoi() { if (daLuu) return DB.ghi("bai", rec); return Promise.resolve(); }
  function ve() {
    var top = $("sheetBody").scrollTop, m = mauChuan(rec.mau) || mauKy(), o = tinhBai(rec), d = dem(o), ts = S.ky.ds[rec.sbd];
    var mdOptions = Object.keys(S.ky.bang);
    var h = '<div class="card"><div class="hd"><div><label>Số báo danh</label><input type="text" id="vSbd" inputmode="numeric" value="' + esc(rec.sbd) + '"></div><div><label>Mã đề</label><input type="text" id="vMd" value="' + esc(rec.md) + '"' + (mdOptions.length ? ' list="dlMd"' : "") + '></div></div>' +
      '<datalist id="dlMd">' + mdOptions.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</datalist>" +
      (ts ? '<div style="margin-top:6px"><b>' + esc(ts.ten) + '</b> <span class="mu">' + esc(ts.lop) + "</span></div>" : "") +
      '<div style="margin-top:8px" class="mu">Điểm</div><div class="diem">' + (o.d ? ft(o.d.tong) : "—") + "</div>" +
      (d ? '<div class="mu">P1: ' + d.n1 + "/" + d.t1 + " = " + ft(o.d.p1) + " · P2: " + d.n2 + "/" + d.t2 + " = " + ft(o.d.p2) + " · P3: " + d.n3 + "/" + d.t3 + " = " + ft(o.d.p3) + "</div>" : '<div class="mu">Chưa có đáp án cho mã đề này</div>') +
      o.loi.map(function (l) { return '<div class="warn">⚠ ' + esc(l) + "</div>"; }).join("") + "</div>" +
      '<canvas id="kqCanvas"></canvas><div class="mu" style="margin:6px 2px">Xanh lá: đúng · Đỏ: sai · Vàng: đáp án đúng · Xanh dương: đã đọc</div>' + panelSua(rec, m, o);
    $("sheetBody").innerHTML = h; $("sheetBody").scrollTop = top; if (bmp) veLenAnh($("kqCanvas"), bmp, rec);
    var e1 = $("vSbd"); e1.onchange = function () { rec.sbd = this.value.trim(); rec.sua.SBD = 1; luuDoi().then(ve); };
    var e2 = $("vMd"); e2.onchange = function () { rec.md = this.value.trim(); rec.sua.MD = 1; luuDoi().then(ve); };
    Array.prototype.forEach.call($("sheetBody").querySelectorAll("button[data-k]"), function (e) { e.onclick = function () { var q = e.dataset.k; rec.ts[q] = rec.ts[q] === e.dataset.v ? "" : e.dataset.v; rec.sua[q] = 1; luuDoi().then(ve); }; });
    Array.prototype.forEach.call($("sheetBody").querySelectorAll("button[data-p2]"), function (e) { e.onclick = function () { var key = e.dataset.p2, x = m.p2.filter(function (z) { return z.key === key; })[0], v = (rec.ts[key] || "").split(""); while (v.length < x.soY) v.push("_"); var i = +e.dataset.i; v[i] = v[i] === e.dataset.v ? "_" : e.dataset.v; rec.ts[key] = v.join("").replace(/_+$/, ""); rec.sua[key] = 1; luuDoi().then(ve); }; });
    Array.prototype.forEach.call($("sheetBody").querySelectorAll("input[data-p3]"), function (e) { e.onchange = function () { rec.ts[e.dataset.p3] = e.value.trim().replace(/\./g, ","); rec.sua[e.dataset.p3] = 1; luuDoi().then(ve); }; });
  }
  function nut() {
    if (moi) { moSheet("Kết quả vừa chấm", "", '<button class="b gh" id="bBo">Bỏ</button><button class="b ok" id="bLuu">Lưu &amp; chấm tiếp</button>', function () { dangCham = false; yenN = 0; truoc = null; if (stream) msg("Đưa 4 ô vuông đen vào khung"); });
      $("bBo").onclick = function () { dongSheet(); }; $("bLuu").onclick = luuMoi; }
    else { moSheet("Bài làm", "", '<button class="b rd" id="bXoa">Xóa bài này</button><button class="b" id="bDong">Xong</button>', function () { veBai(); capNhatDau(); });
      $("bXoa").onclick = function () { if (confirm("Xóa bài làm này?")) DB.xoa("bai", rec.id).then(function () { S.bai = S.bai.filter(function (x) { return x.id !== rec.id; }); dongSheet(); }); }; $("bDong").onclick = function () { dongSheet(); }; }
  }
  function luuMoi() {
    var trung = S.bai.filter(function (x) { return rec.sbd && x.sbd === rec.sbd; }), thay = trung.length && confirm("SBD " + rec.sbd + " đã chấm rồi (" + trung.length + " bài).\nBấm OK để THAY bài cũ bằng bài mới.\nBấm Hủy để lưu thêm bài này (giữ cả hai).");
    var p = Promise.resolve(); if (thay) trung.forEach(function (x) { p = p.then(function () { return DB.xoa("bai", x.id); }); S.bai = S.bai.filter(function (y) { return y.id !== x.id; }); });
    p.then(function () { return DB.ghi("bai", rec); }).then(function () { S.bai.push(rec); daLuu = true; capNhatDau(); sheetDong = function () { dangCham = false; yenN = 0; truoc = null; if (stream) msg("Đưa 4 ô vuông đen vào khung"); }; dongSheet(); toast("Đã lưu · " + S.bai.length + " bài"); });
  }
  nut(); $("sheetBody").innerHTML = '<div class="empty">Đang dựng ảnh…</div>';
}
function panelSua(rec, m, o) {
  var h = '<details class="ed"><summary>Sửa bài làm (nếu máy đọc sai)</summary>', bang = o.bang;
  h += '<div class="sep">PHẦN I</div>'; m.p1.forEach(function (k) { for (var r = 0; r < k.rows; r++) { var q = k.q0 + r, v = rec.ts[String(q)] || ""; h += '<div class="q"><span>Câu ' + q + "</span>" + ["A", "B", "C", "D"].map(function (c) { return '<button data-k="' + q + '" data-v="' + c + '" class="' + (v === c ? "on" : "") + '">' + c + "</button>"; }).join("") + "</div>"; } });
  if (m.p2.length) { h += '<div class="sep">PHẦN II</div>'; m.p2.forEach(function (x) { var v = rec.ts[x.key] || ""; h += '<div class="q"><span>Câu ' + x.n + "</span>"; for (var i = 0; i < x.soY; i++) h += '<div class="y"><em>' + "abcdefghijklmnopqrstuvwxyz"[i] + '</em><button data-p2="' + x.key + '" data-i="' + i + '" data-v="Đ" class="' + (v[i] === "Đ" ? "dg" : "") + '">Đ</button><button data-p2="' + x.key + '" data-i="' + i + '" data-v="S" class="' + (v[i] === "S" ? "on" : "") + '">S</button></div>'; h += "</div>"; }); }
  if (m.p3.length) { h += '<div class="sep">PHẦN III (viết đáp số, vd 4,95 hoặc -3)</div>'; m.p3.forEach(function (x) { h += '<div class="q"><span>Câu ' + x.n + '</span><input type="text" data-p3="' + x.key + '" value="' + esc((rec.ts[x.key] || "").replace(/_/g, "")) + '"></div>'; }); }
  return h + "</details>";
}

// ------------------------------------------------------------------ TAB BÀI LÀM
var loc = { q: "", sx: "t" };
function dsHienThi() {
  var q = loc.q.trim().toLowerCase(), a = S.bai.map(function (r) { var o = tinhBai(r), t = S.ky.ds[r.sbd]; return { r: r, o: o, ten: t ? t.ten : "", diem: o.d ? o.d.tong : null }; });
  if (q) a = a.filter(function (x) { return (x.r.sbd || "").toLowerCase().indexOf(q) >= 0 || x.ten.toLowerCase().indexOf(q) >= 0; });
  var cmp = { t: function (x, y) { return x.r.t - y.r.t; }, s: function (x, y) { return String(x.r.sbd).localeCompare(String(y.r.sbd)); }, d: function (x, y) { return (y.diem == null ? -1 : y.diem) - (x.diem == null ? -1 : x.diem); }, l: function (x, y) { return y.o.loi.length - x.o.loi.length; } }[loc.sx];
  return a.sort(cmp);
}
function veBai() {
  var a = dsHienThi(), c = document.activeElement && document.activeElement.id === "tim", h = '<div class="pad" style="padding-bottom:0">';
  if (!S.bai.length) { $("t-bai").innerHTML = '<div class="empty">Chưa có bài nào.<br>Sang tab "Chấm" để quét phiếu, bấm "Lưu &amp; chấm tiếp" để thêm vào đây.</div>'; return; }
  var ds = S.bai.map(function (r) { var o = tinhBai(r); return o.d ? o.d.tong : null; }).filter(function (x) { return x != null; });
  var tb = ds.length ? ds.reduce(function (s, x) { return s + x; }, 0) / ds.length : 0;
  h += '<div class="stat"><div><b>' + S.bai.length + "</b><span>bài đã chấm</span></div><div><b>" + (ds.length ? ft(tb) : "—") + "</b><span>điểm TB</span></div><div><b>" + (ds.length ? ft(Math.max.apply(null, ds)) : "—") + "</b><span>cao nhất</span></div><div><b>" + (ds.length ? ft(Math.min.apply(null, ds)) : "—") + "</b><span>thấp nhất</span></div></div>";
  h += '<div class="row" style="margin:0 0 8px"><input type="search" id="tim" placeholder="Tìm theo SBD hoặc tên" value="' + esc(loc.q) + '" style="flex:2"><select id="sx" style="flex:1"><option value="t"' + (loc.sx === "t" ? " selected" : "") + '>Mới chấm</option><option value="s"' + (loc.sx === "s" ? " selected" : "") + '>Theo SBD</option><option value="d"' + (loc.sx === "d" ? " selected" : "") + '>Điểm cao</option><option value="l"' + (loc.sx === "l" ? " selected" : "") + '>Có cảnh báo</option></select></div></div>';
  h += "<table><tr><th>#</th><th>SBD</th><th>Họ tên</th><th>MĐ</th><th>Điểm</th></tr>";
  a.forEach(function (x, i) { h += '<tr data-id="' + x.r.id + '"><td>' + (i + 1) + "</td><td>" + esc(x.r.sbd || "?") + "</td><td>" + esc(x.ten) + (x.o.loi.length ? " ⚠" : "") + "</td><td>" + esc(x.r.md || "") + '</td><td class="n"><b>' + (x.diem == null ? "—" : ft(x.diem)) + "</b></td></tr>"; });
  $("t-bai").innerHTML = h + "</table>";
  $("tim").oninput = function () { loc.q = this.value; var p = this.selectionStart; veBai(); var e = $("tim"); e.focus(); e.setSelectionRange(p, p); };
  $("sx").onchange = function () { loc.sx = this.value; veBai(); };
  Array.prototype.forEach.call($("t-bai").querySelectorAll("tr[data-id]"), function (tr) { tr.onclick = function () { var r = S.bai.filter(function (x) { return x.id === tr.dataset.id; })[0]; if (r) moBai(r, false); }; });
}

// ------------------------------------------------------------------ TAB XUẤT
function duLieuXuat() {
  return dsHienThiTatCa().map(function (x) { var r = x.r, t = S.ky.ds[r.sbd] || {}, o = x.o; return { sbd: r.sbd, ten: t.ten || "", ns: t.ns || "", lop: t.lop || "", mon: monCua(r.md), md: r.md, diem: o.d ? o.d.tong : null, trangThai: o.loi.length ? o.loi.join(" | ") : "OK", ts: r.ts, diemCau: o.d ? o.d.diemCau : {} }; });
}
function dsHienThiTatCa() { return S.bai.slice().sort(function (a, b) { return a.t - b.t; }).map(function (r) { return { r: r, o: tinhBai(r) }; }); }
function ten(base, ext) { return base.replace(/[^\w\-]+/g, "_") + "_" + new Date().toISOString().slice(0, 10) + ext; }
function veXuat() {
  var n = S.bai.length, h = '<div class="pad">';
  h += '<div class="card"><h3>Bảng điểm</h3><p class="mu" style="margin:0">' + n + ' bài đã chấm. Excel có sheet tổng hợp, từng lớp và sheet bài làm chi tiết (giống bản Windows).</p><div class="row"><button class="b ok" id="xX"' + (n ? "" : " disabled") + '>Xuất Excel (.xlsx)</button><button class="b gh" id="xC"' + (n ? "" : " disabled") + '>Xuất CSV</button></div></div>';
  h += '<div class="card"><h3>Ảnh bài đã chấm</h3><p class="mu" style="margin:0">Gói .zip gồm ảnh từng bài có vòng xanh/đỏ/vàng và điểm ở đầu ảnh.</p><div class="row"><button class="b" id="xA"' + (n ? "" : " disabled") + '>Xuất ảnh (.zip)</button></div></div>';
  h += '<div class="card"><h3>Sao lưu &amp; khôi phục</h3><p class="mu" style="margin:0">Lưu toàn bộ kỳ thi (mẫu, đáp án, thí sinh, bài làm đã sửa) thành một file; dùng để chuyển sang máy khác hoặc phòng khi mất dữ liệu.</p><div class="row"><button class="b gh" id="xS">Sao lưu kỳ thi (.json)</button><button class="b gh" id="xR">Khôi phục từ file</button></div></div>';
  h += '<div class="card"><h3>Xóa</h3><div class="row"><button class="b rd" id="xD"' + (n ? "" : " disabled") + '>Xóa toàn bộ bài đã chấm</button></div></div></div>';
  $("t-xuat").innerHTML = h;
  $("xX").onclick = function () { var sheets = DVKData.bangDiemXlsx(duLieuXuat(), S.ky.bang, S.ky.ten); taiXuong(ten("KetQua_" + S.ky.ten, ".xlsx"), DVKXlsx.ghiXlsx(sheets), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); };
  $("xC").onclick = function () { var L = [["STT", "SBD", "Họ và tên", "Lớp", "Mã đề", "Điểm", "Ghi chú"]]; duLieuXuat().forEach(function (b, i) { L.push([i + 1, b.sbd, b.ten, b.lop, b.md, b.diem == null ? "" : ft(b.diem), b.trangThai]); });
    taiXuong(ten("KetQua_" + S.ky.ten, ".csv"), "﻿" + L.map(function (l) { return l.map(function (x) { x = String(x); return /[",;\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(";"); }).join("\r\n"), "text/csv;charset=utf-8"); };
  $("xA").onclick = xuatAnh;
  $("xS").onclick = function () { var j = { dvk: 1, ky: S.ky, mauDung: {}, bai: S.bai.map(function (r) { var c = Object.assign({}, r); delete c.anh; return c; }) }; var t = tatCaMau(); if (S.mauUser[S.ky.mau]) j.mauDung[S.ky.mau] = t[S.ky.mau]; taiXuong(ten("SaoLuu_" + S.ky.ten, ".json"), JSON.stringify(j), "application/json"); toast("Bản sao lưu không chứa ảnh bài làm"); };
  $("xR").onclick = function () { chonFile(".json").then(function (f) { if (!f) return; return docChu(f).then(function (t) { var j = JSON.parse(t); if (!j.dvk || !j.ky) throw new Error("x"); var k = j.ky; k.id = moiId(); k.ten = k.ten + " (khôi phục)"; Object.keys(j.mauDung || {}).forEach(function (n) { S.mauUser[n] = j.mauDung[n]; DB.ghi("mau", { ten: n, json: j.mauDung[n] }); });
      S.kys.push(k); return DB.ghi("ky", k).then(function () { return chonKy(k.id); }).then(function () { toast("Đã khôi phục kỳ thi (không có ảnh bài làm)"); }); }).catch(function () { alert("File sao lưu không hợp lệ."); }); }); };
  $("xD").onclick = function () { if (confirm("Xóa toàn bộ " + n + " bài đã chấm của kỳ thi này?")) DB.xoaBaiCua(S.ky.id).then(function () { S.bai = []; capNhatDau(); veXuat(); }); };
}
function xuatAnh() {
  var ds = dsHienThiTatCa(), files = [], i = 0, tong = ds.length; toast("Đang tạo ảnh…");
  function tiep() {
    if (i >= ds.length) { taiXuong(ten("AnhDaCham_" + S.ky.ten, ".zip"), DVKXlsx.ghiZip(files), "application/zip"); return; }
    var x = ds[i], r = x.r; createImageBitmap(r.anh).then(function (bmp) {
      var cv = document.createElement("canvas"); veLenAnh(cv, bmp, r); var out = document.createElement("canvas"), pad = 60; out.width = cv.width; out.height = cv.height + pad; var c = out.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, out.width, out.height); c.drawImage(cv, 0, pad);
      var t = S.ky.ds[r.sbd] || {}; c.fillStyle = "#0f172a"; c.font = "bold 22px sans-serif"; c.fillText("SBD " + (r.sbd || "?") + (t.ten ? " - " + t.ten : "") + "   Mã đề " + (r.md || "?"), 10, 26); c.fillStyle = "#dc2626"; c.font = "bold 26px sans-serif"; c.fillText("Điểm: " + (x.o.d ? ft(x.o.d.tong) : "—"), 10, 54);
      return new Promise(function (ok) { out.toBlob(ok, "image/jpeg", 0.85); });
    }).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { files.push({ name: String(i + 1).padStart(3, "0") + "_" + (r.sbd || "SBD") + "_" + (x.o.d ? ft(x.o.d.tong).replace(",", ".") : "x") + ".jpg", data: new Uint8Array(ab) }); i++; if (i % 5 === 0) toast("Ảnh " + i + "/" + tong); tiep(); });
  }
  tiep();
}

// ------------------------------------------------------------------ KHỞI ĐỘNG
DB.mo().then(function () { return Promise.all([DB.tatCa("ky"), DB.tatCa("mau")]); }).then(function (r) {
  r[1].forEach(function (m) { S.mauUser[m.ten] = m.json; });
  S.kys = r[0].sort(function (a, b) { return a.tao - b.tao; });
  var p = Promise.resolve(); if (!S.kys.length) { var n = kyMoi("Kỳ thi 1"); S.kys.push(n); p = DB.ghi("ky", n); }
  var last = null; try { last = localStorage.getItem("dvk_ky"); } catch (e) {}
  return p.then(function () { return chonKy(S.kys.some(function (k) { return k.id === last; }) ? last : S.kys[0].id); });
}).then(function () { if (DB.luuDuoc() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () {});
window.DVKApp = { S: S };
})();
