/* Đọc / ghi file Excel (.xlsx) và nén .zip, không cần thư viện ngoài (dùng DecompressionStream của trình duyệt). */
(function (root) {
  "use strict";
  var enc = new TextEncoder(), dec = new TextDecoder("utf-8");

  // ---------------------------------------------------------------- ZIP đọc
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  async function giaiNen(data) {
    var ds = new DecompressionStream("deflate-raw"), w = ds.writable.getWriter();
    w.write(data); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  /** Trả {tên: hàm async -> Uint8Array} */
  function docZip(buf) {
    var b = new Uint8Array(buf), n = b.length, e = -1, i;
    for (i = n - 22; i >= Math.max(0, n - 70000); i--) if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 5 && b[i + 3] === 6) { e = i; break; }
    if (e < 0) throw new Error("Không phải file .xlsx hợp lệ");
    var cnt = u16(b, e + 10), off = u32(b, e + 16), out = {};
    for (i = 0; i < cnt; i++) {
      var met = u16(b, off + 10), csz = u32(b, off + 20), nl = u16(b, off + 28), xl = u16(b, off + 30), cl = u16(b, off + 32), lh = u32(b, off + 42);
      var name = dec.decode(b.subarray(off + 46, off + 46 + nl));
      (function (met, csz, lh) {
        out[name] = async function () {
          var nl2 = u16(b, lh + 26), xl2 = u16(b, lh + 28), st = lh + 30 + nl2 + xl2, raw = b.subarray(st, st + csz);
          return met === 0 ? raw : giaiNen(raw);
        };
      })(met, csz, lh);
      off += 46 + nl + xl + cl;
    }
    return out;
  }
  function giaiMa(s) {
    return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(+d); }).replace(/&#x([0-9a-fA-F]+);/g, function (m, d) { return String.fromCodePoint(parseInt(d, 16)); }).replace(/&amp;/g, "&");
  }
  function cotSo(ref) { var m = /^([A-Z]+)/.exec(ref), s = 0; for (var i = 0; i < m[1].length; i++) s = s * 26 + m[1].charCodeAt(i) - 64; return s - 1; }

  /** Đọc .xlsx -> [{name, rows:[[chuỗi...]]}]. Ô trống = "". Số giữ dạng chuỗi như trong file (giống pandas dtype=str). */
  async function docXlsx(buf) {
    var z = await docZip(buf);
    async function txt(p) { return z[p] ? dec.decode(await z[p]()) : ""; }
    var wb = await txt("xl/workbook.xml"), rels = await txt("xl/_rels/workbook.xml.rels"), ss = await txt("xl/sharedStrings.xml");
    var strs = [], m, re = /<si[^>]*>([\s\S]*?)<\/si>/g;
    while ((m = re.exec(ss))) { var t = "", r2 = /<t[^>]*>([\s\S]*?)<\/t>/g, mm; while ((mm = r2.exec(m[1]))) t += mm[1]; strs.push(giaiMa(t)); }
    var relMap = {}; re = /<Relationship\b[^>]*>/g;
    while ((m = re.exec(rels))) { var id = /\bId="([^"]*)"/.exec(m[0]), tg = /\bTarget="([^"]*)"/.exec(m[0]); if (id && tg) relMap[id[1]] = tg[1]; }
    var sheets = []; re = /<sheet\b[^>]*>/g;
    while ((m = re.exec(wb))) {
      var nm = /\bname="([^"]*)"/.exec(m[0]), rid = /\br:id="([^"]*)"/.exec(m[0]); if (!nm || !rid) continue;
      var tg2 = relMap[rid[1]] || ""; tg2 = tg2.replace(/^\//, ""); if (tg2.indexOf("xl/") !== 0) tg2 = "xl/" + tg2;
      var x = await txt(tg2), rows = [], rr = /<row\b[^>]*?(?:\br="(\d+)")?[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, rm;
      while ((rm = rr.exec(x))) {
        var ri = rm[1] ? +rm[1] - 1 : rows.length, row = rows[ri] = rows[ri] || [];
        if (!rm[2]) continue;
        var cr = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, cm;
        while ((cm = cr.exec(rm[2]))) {
          var at = cm[1], ref = /\br="([A-Z]+\d+)"/.exec(at), ty = /\bt="([^"]*)"/.exec(at), ci = ref ? cotSo(ref[1]) : row.length, v = "";
          if (cm[2]) {
            if (ty && ty[1] === "inlineStr") { var tt = "", r3 = /<t[^>]*>([\s\S]*?)<\/t>/g, q; while ((q = r3.exec(cm[2]))) tt += q[1]; v = giaiMa(tt); }
            else { var vv = /<v>([\s\S]*?)<\/v>/.exec(cm[2]); if (vv) v = ty && ty[1] === "s" ? (strs[+vv[1]] || "") : giaiMa(vv[1]); }
          }
          row[ci] = v;
        }
      }
      for (var i = 0; i < rows.length; i++) { rows[i] = rows[i] || []; for (var j = 0; j < rows[i].length; j++) if (rows[i][j] === undefined) rows[i][j] = ""; }
      sheets.push({ name: giaiMa(nm[1]), rows: rows });
    }
    return sheets;
  }

  // ---------------------------------------------------------------- ZIP ghi (không nén)
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  /** files: [{name, data: Uint8Array}] -> Uint8Array */
  function ghiZip(files) {
    var parts = [], cen = [], off = 0, i;
    function w16(a, v) { a.push(v & 255, (v >> 8) & 255); }
    function w32(a, v) { a.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255); }
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), h = [];
      w32(h, 0x04034b50); w16(h, 20); w16(h, 0x0800); w16(h, 0); w16(h, 0); w16(h, 0x21); w32(h, crc); w32(h, f.data.length); w32(h, f.data.length); w16(h, nm.length); w16(h, 0);
      parts.push(new Uint8Array(h), nm, f.data);
      var c = []; w32(c, 0x02014b50); w16(c, 20); w16(c, 20); w16(c, 0x0800); w16(c, 0); w16(c, 0); w16(c, 0x21); w32(c, crc); w32(c, f.data.length); w32(c, f.data.length); w16(c, nm.length); w16(c, 0); w16(c, 0); w16(c, 0); w16(c, 0); w32(c, 0); w32(c, off);
      cen.push(new Uint8Array(c), nm);
      off += h.length + nm.length + f.data.length;
    });
    var cs = 0; cen.forEach(function (p) { cs += p.length; });
    var e = []; w32(e, 0x06054b50); w16(e, 0); w16(e, 0); w16(e, files.length); w16(e, files.length); w32(e, cs); w32(e, off); w16(e, 0);
    var all = parts.concat(cen, [new Uint8Array(e)]), tot = 0; all.forEach(function (p) { tot += p.length; });
    var out = new Uint8Array(tot), o = 0; all.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  // ---------------------------------------------------------------- XLSX ghi
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); }
  function colName(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  /** sheets: [{name, rows:[[giá trị]], tieuDe:n (số dòng đầu in đậm), rong:[độ rộng cột], dongBang:n (dòng tiêu đề bảng, 1-based)}]
   *  giá trị số (number) ghi dạng số; chuỗi ghi dạng chữ. Trả Uint8Array của file .xlsx */
  function ghiXlsx(sheets) {
    var files = [];
    files.push({ name: "[Content_Types].xml", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + '</Types>') });
    files.push({ name: "_rels/.rels", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
    files.push({ name: "xl/workbook.xml", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + '</sheets></workbook>') });
    files.push({ name: "xl/_rels/workbook.xml.rels", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') });
    // styles: 0 thường, 1 tiêu đề lớn, 2 đầu bảng (đậm, nền xanh, chữ trắng, viền), 3 ô có viền, 4 ô số có viền, 5 ô xen kẽ #c7d9f2, 6 số xen kẽ
    files.push({ name: "xl/styles.xml", data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><color rgb="FF1F4E78"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E78"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC7D9F2"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>') });
    sheets.forEach(function (s, si) {
      var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
      var hb0 = s.dongBang || 0;
      if (hb0) x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + hb0 + '" topLeftCell="A' + (hb0 + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
      if (s.rong) x += "<cols>" + s.rong.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>";
      x += "<sheetData>";
      var hb = s.dongBang || 0;
      s.rows.forEach(function (row, ri) {
        x += '<row r="' + (ri + 1) + '"' + (ri + 1 === hb ? ' ht="30" customHeight="1"' : "") + ">";
        row.forEach(function (v, ci) {
          if (v === "" || v == null) return;
          var st = 0;
          if (ri === 0 && ri + 1 !== hb) st = 1; else if (hb && ri + 1 === hb) st = 2; else if (hb && ri + 1 > hb) { var le = (ri - hb) % 2 === 1; st = typeof v === "number" ? (le ? 6 : 4) : (le ? 5 : 3); }
          var ref = colName(ci) + (ri + 1);
          x += typeof v === "number" && isFinite(v) ? '<c r="' + ref + '" s="' + st + '"><v>' + v + "</v></c>" : '<c r="' + ref + '" s="' + st + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + "</t></is></c>";
        });
        x += "</row>";
      });
      x += "</sheetData>";
      x += "</worksheet>";
      files.push({ name: "xl/worksheets/sheet" + (si + 1) + ".xml", data: enc.encode(x) });
    });
    return ghiZip(files);
  }
  var API = { docXlsx: docXlsx, ghiXlsx: ghiXlsx, ghiZip: ghiZip, docZip: docZip };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.DVKXlsx = API;
})(typeof window !== "undefined" ? window : this);
