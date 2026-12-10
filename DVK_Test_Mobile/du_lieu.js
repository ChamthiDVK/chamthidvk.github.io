/* Dữ liệu kỳ thi: nạp đáp án Excel, danh sách thí sinh, xuất bảng điểm. Bám theo bản Windows. */
(function (root) {
  "use strict";
  function laTrong(v) { return v === undefined || v === null || String(v).trim() === ""; }
  function chuanMa(v) { var s = String(v == null ? "" : v).trim(); return /\.0$/.test(s) ? s.slice(0, -2) : s; }
  function phanTichMuc(raw) {
    var s = String(raw).trim().replace(/,/g, "."); if (!s) throw new Error("trống");
    var m = /^([0-9]+(?:\.[0-9]+)?)\s*\/\s*([0-9]+(?:\.[0-9]+)?)$/.exec(s);
    if (m) { var tong = parseFloat(m[1]), soY = Math.max(1, Math.round(parseFloat(m[2])));
      if (soY === 4) return [tong, [1, 2, 3, 4].map(function (k) { return Math.round(tong * k / 4 * 1e6) / 1e6; })];
      return [Math.round(tong / soY * 1e6) / 1e6, null]; }
    m = /^([0-9]+(?:\.[0-9]+)?)\s*%$/.exec(s);
    if (m) { var t2 = parseFloat(m[1]); return [t2, [0.1, 0.25, 0.5, 1.0].map(function (r) { return Math.round(t2 * r * 1e6) / 1e6; })]; }
    var nums = s.split(/\s+/).filter(Boolean).map(parseFloat);
    if (nums.some(isNaN)) throw new Error("điểm sai");
    return nums.length >= 4 ? [nums[nums.length - 1], nums.slice(0, 4)] : [nums[0], null];
  }
  function laDungSai(da) { return da.length >= 4 && da.length <= 8 && da.replace(/D/g, "Đ").split("").every(function (c) { return c === "Đ" || c === "S" || c === "*"; }); }
  function laPhan3(da) {
    var s = String(da || "").trim(); if (!s || !/\d/.test(s)) return false;
    var p = s.split(/[\/|]/).map(function (x) { return x.trim(); }).filter(Boolean);
    return p.length > 0 && p.every(function (x) { return /^-?[0-9]+(?:[.,][0-9]+)?$/.test(x); });
  }
  /** rows của từng sheet -> {bang:{mãđề:{khóa:[đáp án, điểm, mức]}}, nhom:{tên:[mãđề...]}} (cùng cách đọc như bản Windows) */
  function docDapAnExcel(sheets) {
    var bang = {}, nhom = {};
    sheets.forEach(function (sh) {
      if (["data", "sbd", "thi sinh", "thí sinh", "danh sach", "danh sách"].indexOf(sh.name.trim().toLowerCase()) >= 0) return;
      var R = sh.rows; if (!R.length) return;
      var hr = -1;
      for (var r = 0; r < Math.min(15, R.length); r++) if ((R[r] || []).some(function (v) { var t = String(v || "").toLowerCase(); return t.indexOf("câu hỏi") >= 0 || t.indexOf("cau hoi") >= 0; })) { hr = r; break; }
      if (hr < 0) return;
      var H = R[hr], nc = H.length, blocks = [], c = 0;
      while (c < nc) {
        var ct = laTrong(H[c]) ? "" : String(H[c]).trim().toLowerCase();
        if (ct.indexOf("câu hỏi") >= 0 || ct.indexOf("cau hoi") >= 0) {
          var colCau = c, colDiem = null, mds = [];
          for (var k = c + 1; k < nc; k++) {
            var ht = laTrong(H[k]) ? "" : String(H[k]).trim();
            if (!ht) break;
            if (ht.toLowerCase().indexOf("điểm") >= 0 || ht.toLowerCase().indexOf("diem") >= 0) { colDiem = k; break; }
            mds.push([k, chuanMa(ht)]);
          }
          if (colDiem !== null && mds.length) {
            var nhan = "";
            if (hr > 0) { var top = []; for (var ci = colCau; ci <= colDiem; ci++) { var tv = (R[hr - 1] || [])[ci]; if (!laTrong(tv)) top.push(String(tv).trim()); } nhan = top.join(" - "); }
            var ten = (nhan || sh.name).replace(/^(?:Môn|Mon)\s*-\s*/i, "").trim();
            blocks.push([colCau, mds, colDiem, ten]); c = colDiem + 1; continue;
          }
        }
        c++;
      }
      blocks.forEach(function (b) {
        var colCau = b[0], mds = b[1], colDiem = b[2], ten = b[3], dsMd = mds.map(function (x) { return x[1]; }).filter(Boolean);
        if (!dsMd.length) return;
        var st = {}; dsMd.forEach(function (md) { bang[md] = {}; st[md] = { p1: 0, p2: 0, p3: 0, qp2: false, qp3: false, last: 0 }; });
        var coDL = false;
        for (var ri = hr + 1; ri < R.length; ri++) {
          var row = R[ri] || [], rawCau = row[colCau], rawDiem = row[colDiem];
          if (laTrong(rawCau) || laTrong(rawDiem)) continue;
          var dh = String(rawDiem).trim(), dv, muc; if (!dh) continue;
          try { var pm = phanTichMuc(dh); dv = pm[0]; muc = pm[1]; } catch (e) { continue; }
          var cau = String(rawCau).trim().toUpperCase().replace(/\.0$/, ""), cur = parseFloat(cau); if (isNaN(cur) || !/^\d+$/.test(cau)) cur = null;
          mds.forEach(function (x) {
            var md = x[1]; if (!md) return;
            var raw = row[x[0]]; if (laTrong(raw)) return;
            var da = String(raw).trim().toUpperCase().replace(/\./g, ","), s = st[md];
            var reset = cur !== null && s.last > 1 && cur <= s.last;
            coDL = true;
            if (laDungSai(da)) { var dc = da.replace(/D/g, "Đ"); s.p2++; s.qp2 = true; bang[md]["P2_" + s.p2] = [dc, dv, muc]; }
            else if (s.qp2 || s.qp3 || reset || cau.indexOf("P3_") === 0 || laPhan3(da)) { s.p3++; s.qp3 = true; bang[md]["P3_" + s.p3] = [da, dv, null]; }
            else { s.p1++; var key; if (cur !== null) { s.last = cur; key = String(cur); } else key = String(s.p1); bang[md][key] = [da, dv, null]; }
          });
        }
        if (coDL) { var t = ten, n = 2; while (nhom[t]) t = ten + " (" + (n++) + ")"; nhom[t] = dsMd; }
      });
    });
    return { bang: bang, nhom: nhom };
  }
  function ngayTuSo(v) {
    var s = String(v == null ? "" : v).trim();
    if (/^\d{4,6}(\.\d+)?$/.test(s) && +s > 1000 && +s < 80000) { var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + d.getUTCFullYear(); }
    return s;
  }
  /** Danh sách thí sinh từ các sheet Excel (cột: Số báo danh / Họ tên / Ngày sinh / Lớp). */
  function docDanhSach(sheets) {
    var out = {}, ds = sheets.filter(function (s) { return s.name.trim().toLowerCase() === "sbd"; }); if (!ds.length) ds = sheets;
    ds.forEach(function (sh) {
      if (!sh.rows.length) return;
      var H = sh.rows[0].map(function (c) { return String(c || "").trim(); }), low = H.map(function (c) { return c.toLowerCase(); });
      var cS = low.findIndex(function (c) { return c === "số báo danh" || c === "so bao danh" || c === "sbd"; }); if (cS < 0) return;
      var cT = low.findIndex(function (c) { return c.indexOf("họ") >= 0 || c.indexOf("tên") >= 0; }), cN = low.findIndex(function (c) { return c.indexOf("sinh") >= 0; }), cL = low.findIndex(function (c) { return c.indexOf("lớp") >= 0 || c.indexOf("lop") >= 0; });
      for (var i = 1; i < sh.rows.length; i++) {
        var r = sh.rows[i], sbd = String(r[cS] == null ? "" : r[cS]).trim().replace(/\.0$/, ""); if (!sbd) continue;
        out[sbd] = { ten: cT >= 0 ? String(r[cT] || "").trim() : "", ns: cN >= 0 ? ngayTuSo(r[cN]) : "", lop: cL >= 0 ? String(r[cL] || "").trim() : "" };
      }
    });
    return out;
  }
  /** Dán văn bản "SBD, Họ tên, Lớp" (ngăn bằng , ; hoặc tab). */
  function docDanhSachChu(txt) {
    var out = {};
    String(txt || "").split(/\r?\n/).forEach(function (l) { var p = l.split(/[,;\t]/).map(function (x) { return x.trim(); }); if (p[0]) out[p[0]] = { ten: p[1] || "", ns: "", lop: p[2] || "" }; });
    return out;
  }

  // ------------------------------------------------------------ XUẤT BẢNG ĐIỂM
  function lam(x) { return Math.round(x * 10000) / 10000; }
  /** bai: [{sbd, ten, ns, lop, mon, md, diem, trangThai, ts, diemCau:{khóa: điểm}}]; bang: {md:{khóa:..}} */
  function bangDiemXlsx(bai, bang, tenKyThi) {
    var soP1 = 0, soP2 = 0, soP3 = 0;
    Object.keys(bang).forEach(function (md) { Object.keys(bang[md]).forEach(function (k) {
      if (k.indexOf("P2_") === 0) soP2 = Math.max(soP2, +k.slice(3)); else if (k.indexOf("P3_") === 0) soP3 = Math.max(soP3, +k.slice(3)); else if (/^\d+$/.test(k)) soP1 = Math.max(soP1, +k);
    }); });
    var tieuDe = ["STT", "SBD", "Họ và tên", "Ngày sinh", "Lớp", "Môn", "Mã đề", "Tổng điểm", "Trạng thái"], i;
    for (i = 1; i <= soP1; i++) tieuDe.push("C" + i); for (i = 1; i <= soP2; i++) tieuDe.push("P2_C" + i); for (i = 1; i <= soP3; i++) tieuDe.push("P3_C" + i);
    function sheet(ten, ds, tieuDeText) {
      var rows = [[tieuDeText], ["Xuất lúc: " + new Date().toLocaleString("vi-VN")], [], [], tieuDe];
      ds.forEach(function (b, idx) {
        var bd = bang[b.md] || {}, row = [idx + 1, b.sbd || "", b.ten || "", b.ns || "", b.lop || "", b.mon || "", b.md || "", b.diem == null ? "" : b.diem, b.trangThai || ""];
        for (var q = 1; q <= soP1; q++) row.push(bd[q] ? lam((b.diemCau || {})[q] || 0) : "");
        for (q = 1; q <= soP2; q++) row.push(bd["P2_" + q] ? lam((b.diemCau || {})["P2_" + q] || 0) : "");
        for (q = 1; q <= soP3; q++) row.push(bd["P3_" + q] ? lam((b.diemCau || {})["P3_" + q] || 0) : "");
        rows.push(row);
      });
      var rong = [6, 14, 26, 12, 9, 14, 8, 10, 28]; while (rong.length < tieuDe.length) rong.push(6.5);
      return { name: ten, rows: rows, dongBang: 5, rong: rong };
    }
    var sheets = [sheet("TongHop", bai, "BẢNG TỔNG HỢP KẾT QUẢ CHẤM THI TRẮC NGHIỆM" + (tenKyThi ? " - " + tenKyThi.toUpperCase() : ""))];
    var theoLop = {}; bai.forEach(function (b) { var l = (b.lop || "").trim() || "ChuaXacDinhLop"; (theoLop[l] = theoLop[l] || []).push(b); });
    var dung = { TongHop: 1 };
    Object.keys(theoLop).sort().forEach(function (l) {
      var t = l.replace(/[\\\/*?:\[\]]/g, "_").slice(0, 28) || "Lop", base = t, n = 2; while (dung[t]) t = (base + "_" + (n++)).slice(0, 31); dung[t] = 1;
      sheets.push(sheet(t, theoLop[l], "KẾT QUẢ LỚP " + l.toUpperCase()));
    });
    // Bài làm chi tiết: đáp án thí sinh đã tô
    var ct = ["STT", "SBD", "Họ và tên", "Lớp", "Mã đề", "Điểm"], j; for (j = 1; j <= soP1; j++) ct.push("C" + j); for (j = 1; j <= soP2; j++) ct.push("P2_" + j); for (j = 1; j <= soP3; j++) ct.push("P3_" + j);
    var rows2 = [["BÀI LÀM CHI TIẾT (ĐÁP ÁN THÍ SINH ĐÃ TÔ)"], [], [], [], ct];
    bai.forEach(function (b, idx) {
      var r = [idx + 1, b.sbd || "", b.ten || "", b.lop || "", b.md || "", b.diem == null ? "" : b.diem], ts = b.ts || {}, q;
      for (q = 1; q <= soP1; q++) r.push(ts[q] || ""); for (q = 1; q <= soP2; q++) r.push(ts["P2_" + q] || ""); for (q = 1; q <= soP3; q++) r.push(ts["P3_" + q] || "");
      rows2.push(r);
    });
    var rg = [6, 14, 26, 9, 8, 9]; while (rg.length < ct.length) rg.push(7);
    sheets.push({ name: "BaiLam", rows: rows2, dongBang: 5, rong: rg });
    return sheets;
  }
  var API = { docDapAnExcel: docDapAnExcel, docDanhSach: docDanhSach, docDanhSachChu: docDanhSachChu, bangDiemXlsx: bangDiemXlsx, phanTichMuc: phanTichMuc };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.DVKData = API;
})(typeof window !== "undefined" ? window : this);
