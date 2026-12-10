/* Chấm thi DVK-TestPro - bản WEB (điện thoại). Bộ nhận dạng viết bằng JavaScript thuần, không cần thư viện ngoài.
   Bám theo thuật toán của bản Windows (omr_core.py): 4 ô đen -> bẻ phẳng khung 1600x2260 -> đọc lưới ô tròn.
   Mọi ảnh xử lý ngay trên máy, không gửi đi đâu. */
(function (root) {
  "use strict";
  var W = 1600, H = 2260;
  var HE_SO_NGUONG = 1.0;

  // ------------------------------------------------------------------ MẪU PHIẾU
  function laTuyChinh(t) { return !!(t && t._meta && t._meta.mode === "custom"); }
  function mau8SBD(t) {
    if (!t) return false;
    if (t.P2_5 || t.P2_6 || t.P2_7 || t.P2_8) return true;
    if (t.SBD && (t.SBD[2] - t.SBD[0]) > 0.165) return true;
    if (t.MA_DE && (t.MA_DE[2] - t.MA_DE[0]) > 0.082) return true;
    return false;
  }
  function mau4MD(t) {
    if (!t) return false;
    if (t.P2_5 || t.P2_6 || t.P2_7 || t.P2_8) return true;
    return !!(t.MA_DE && (t.MA_DE[2] - t.MA_DE[0]) > 0.082);
  }
  function khoiTC(t, loai) {
    return (t._meta.blocks || []).filter(function (b) { return b.type === loai && t[b.id] && t[b.id].length === 4; });
  }
  /** Chuẩn hóa mẫu JSON (của bản Windows) thành cấu trúc dễ dùng. */
  function chuanHoaMau(t, ten) {
    var o = { ten: ten || "", sbd: null, md: null, p1: [], p2: [], p3: [], neo: null };
    var tc = laTuyChinh(t);
    if (tc) {
      var s = khoiTC(t, "sbd"); if (s.length) o.sbd = { box: t[s[0].id], cols: +s[0].cols };
      var m = khoiTC(t, "made"); if (m.length) o.md = { box: t[m[0].id], cols: +m[0].cols };
      khoiTC(t, "p1").forEach(function (b) { o.p1.push({ key: b.id, box: t[b.id], q0: +(b.start_q || 1), rows: +(b.rows || 1) }); });
      khoiTC(t, "p2").forEach(function (b) {
        var x = t[b.id], q1 = +(b.start_q || 1), n = Math.max(1, +(b.end_q || 1) - q1 + 1), dy = (x[3] - x[1]) / n;
        var soY = Math.max(1, Math.min(26, +(b.so_y || 4) || 4));
        for (var i = 0; i < n; i++) o.p2.push({ n: q1 + i, key: "P2_" + (q1 + i), box: [x[0], x[1] + i * dy, x[2], x[1] + (i + 1) * dy], soY: soY });
      });
      khoiTC(t, "p3").forEach(function (b) {
        var x = t[b.id], q1 = +(b.start_q || 1), n = Math.max(1, +(b.end_q || 1) - q1 + 1), dx = (x[2] - x[0]) / n;
        for (var i = 0; i < n; i++) o.p3.push({ n: q1 + i, key: "P3_" + (q1 + i), box: [x[0] + i * dx, x[1], x[0] + (i + 1) * dx, x[3]] });
      });
      var nc = t._meta.neo_chinh;
      if (t._meta.has_anchors !== false && nc && nc.neo && nc.neo.length === 4) {
        var tr = t._meta.dich_neo === "trang";
        o.neo = {
          trang: tr, ref: [nc.ref_w || 1654, nc.ref_h || 2339],
          exp: nc.neo.map(function (d) { return { x: +d.x, y: +d.y, w: +d.w, h: +d.h }; }),
          dst: tr ? nc.neo.map(function (d) { return [d.x * W, d.y * H]; }) : [[90, 95], [1510, 95], [1510, 2145], [90, 2145]]
        };
      } else if (t._meta.has_anchors !== false) {
        o.neo = { trang: false, ref: null, exp: null, dst: [[90, 95], [1510, 95], [1510, 2145], [90, 2145]] };
      }
      o.khongNeo = t._meta.has_anchors === false;
    } else {
      var n8 = mau8SBD(t), n4 = mau4MD(t);
      if (t.SBD) o.sbd = { box: t.SBD, cols: n8 ? 8 : 6 };
      if (t.MA_DE) o.md = { box: t.MA_DE, cols: n4 ? 4 : 3 };
      for (var c = 1; c <= 4; c++) if (t["P1_C" + c]) o.p1.push({ key: "P1_C" + c, box: t["P1_C" + c], q0: (c - 1) * 10 + 1, rows: 10 });
      for (var i = 1; i <= (n4 ? 8 : 4); i++) if (t["P2_" + i]) o.p2.push({ n: i, key: "P2_" + i, box: t["P2_" + i], soY: 4 });
      for (var j = 1; j <= 6; j++) if (t["P3_" + j]) o.p3.push({ n: j, key: "P3_" + j, box: t["P3_" + j] });
      o.neo = { trang: false, ref: null, exp: null, coTD: 0.0325, dst: [[90, 95], [1510, 95], [1510, 2145], [90, 2145]] };
    }
    return o;
  }

  // ------------------------------------------------------------------ ẢNH CƠ BẢN
  function rgbaToGray(rgba, w, h) {
    var g = new Uint8ClampedArray(w * h);
    for (var i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 299 + rgba[j + 1] * 587 + rgba[j + 2] * 114) / 1000;
    return g;
  }
  function thuNho(g, w, h, maxSide) {
    var s = Math.max(w, h);
    if (s <= maxSide) return { g: g, w: w, h: h, k: 1 };
    var k = maxSide / s, nw = Math.max(1, Math.round(w * k)), nh = Math.max(1, Math.round(h * k));
    var out = new Uint8ClampedArray(nw * nh), bx = w / nw, by = h / nh;
    for (var y = 0; y < nh; y++) {
      var y0 = Math.floor(y * by), y1 = Math.max(y0 + 1, Math.floor((y + 1) * by));
      for (var x = 0; x < nw; x++) {
        var x0 = Math.floor(x * bx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * bx)), sum = 0, n = 0;
        for (var yy = y0; yy < y1; yy++) { var r = yy * w; for (var xx = x0; xx < x1; xx++) { sum += g[r + xx]; n++; } }
        out[y * nw + x] = sum / n;
      }
    }
    return { g: out, w: nw, h: nh, k: w / nw };      // k: nhân tọa độ nhỏ -> lớn
  }
  /** Trung bình cửa sổ (2r+1) bằng ảnh tích phân; biên được kẹp. Trả Float32Array. */
  function trungBinh(g, w, h, r) {
    var iw = w + 1, I = new Float64Array(iw * (h + 1));
    for (var y = 0; y < h; y++) {
      var row = 0;
      for (var x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * iw + x + 1] = I[y * iw + x + 1] + row; }
    }
    var out = new Float32Array(w * h);
    for (var y2 = 0; y2 < h; y2++) {
      var ya = Math.max(0, y2 - r), yb = Math.min(h - 1, y2 + r);
      for (var x2 = 0; x2 < w; x2++) {
        var xa = Math.max(0, x2 - r), xb = Math.min(w - 1, x2 + r);
        var s = I[(yb + 1) * iw + xb + 1] - I[ya * iw + xb + 1] - I[(yb + 1) * iw + xa] + I[ya * iw + xa];
        out[y2 * w + x2] = s / ((xb - xa + 1) * (yb - ya + 1));
      }
    }
    return out;
  }
  /** Ngưỡng thích nghi: 1 nếu (ảnh đã làm mờ) <= trung bình cửa sổ - C. */
  function nguongThichNghi(g, w, h, blurR, winR, C) {
    var b = blurR > 0 ? trungBinh(g, w, h, blurR) : g;
    var m = trungBinh(b, w, h, winR), out = new Uint8Array(w * h);
    for (var i = 0; i < out.length; i++) out[i] = b[i] <= m[i] - C ? 1 : 0;
    return out;
  }
  function otsu(g, n) {
    var hist = new Float64Array(256), i;
    for (i = 0; i < n; i++) hist[g[i] | 0]++;
    var tot = n, sum = 0; for (i = 0; i < 256; i++) sum += i * hist[i];
    var sB = 0, wB = 0, best = 0, th = 127;
    for (i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue; var wF = tot - wB; if (!wF) break;
      sB += i * hist[i]; var mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; th = i; }
    }
    return th;
  }
  /** Thành phần liên thông (8 hướng) của ảnh nhị phân 0/1. Trả mảng {x,y,w,h,area,cx,cy}. */
  function thanhPhan(bin, w, h) {
    var lab = new Uint8Array(w * h), out = [], stack = new Int32Array(w * h);
    for (var s = 0; s < w * h; s++) {
      if (!bin[s] || lab[s]) continue;
      var sp = 0, minx = w, miny = h, maxx = 0, maxy = 0, area = 0, sx = 0, sy = 0;
      stack[sp++] = s; lab[s] = 1;
      while (sp) {
        var p = stack[--sp], py = (p / w) | 0, px = p - py * w;
        area++; sx += px; sy += py;
        if (px < minx) minx = px; if (px > maxx) maxx = px; if (py < miny) miny = py; if (py > maxy) maxy = py;
        for (var dy = -1; dy <= 1; dy++) {
          var ny = py + dy; if (ny < 0 || ny >= h) continue;
          for (var dx = -1; dx <= 1; dx++) {
            var nx = px + dx; if (nx < 0 || nx >= w) continue;
            var q = ny * w + nx; if (bin[q] && !lab[q]) { lab[q] = 1; stack[sp++] = q; }
          }
        }
      }
      out.push({ x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1, area: area, cx: sx / area, cy: sy / area });
    }
    return out;
  }

  // ------------------------------------------------------------------ TÌM 4 Ô ĐEN (tìm trên toàn ảnh theo hình dạng)
  /** Ứng viên: ô vuông đen đặc. Trả về mảng {cx,cy,w,h,area}. g: ảnh xám đã thu nhỏ. */
  function timOVuongDen(g, w, h) {
    var m = Math.max(w, h), winR = Math.max(12, Math.round(0.035 * m));
    var bin = nguongThichNghi(g, w, h, 1, winR, 22);
    var cs = thanhPhan(bin, w, h), lo = Math.max(5, 0.006 * m), hi = 0.07 * m, out = [];
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (c.w < lo || c.h < lo || c.w > hi || c.h > hi) continue;
      var asp = c.w / c.h; if (asp < 0.62 || asp > 1.6) continue;
      if (c.area < 0.6 * c.w * c.h) continue;
      if (c.x <= 0 || c.y <= 0 || c.x + c.w >= w || c.y + c.h >= h) continue;     // dính mép ảnh = bị cắt
      out.push({ cx: c.cx, cy: c.cy, w: c.w, h: c.h, area: c.area });
    }
    return out;
  }
  function nhanDang(p, a) { return [p[0] - a[0], p[1] - a[1]]; }
  function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
  function dai(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  /** Chọn 4 ô đen cùng cỡ tạo thành hình tứ giác đúng tỉ lệ của mẫu. Trả {pts:[TL,TR,BR,BL], diem, ...} hoặc null.
   *  tiLe: rộng/cao mong đợi của khung 4 neo (mẫu). xoay: dịch vòng thêm (0..3) khi người dùng bấm "Xoay". */
  function chon4Neo(cands, tiLe, xoay, dienTichAnh, tiLeCo) {
    var n = cands.length; if (n < 4) return null;
    var idx = cands.map(function (c, i) { return i; }).sort(function (a, b) { return cands[b].area - cands[a].area; }).slice(0, 22);
    var best = null;
    function xet(a, b, c, d) {
      var cc = [cands[a], cands[b], cands[c], cands[d]];
      var smin = 1e9, smax = 0;
      cc.forEach(function (q) { var s = Math.sqrt(q.area); smin = Math.min(smin, s); smax = Math.max(smax, s); });
      if (smax / smin > 1.55) return;
      var P = cc.map(function (q) { return [q.cx, q.cy]; });
      var gx = (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, gy = (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4;
      P.sort(function (u, v) { return Math.atan2(u[1] - gy, u[0] - gx) - Math.atan2(v[1] - gy, v[0] - gx); });   // theo chiều kim đồng hồ (ảnh)
      if (cross(P[0], P[1], P[2]) <= 0 || cross(P[1], P[2], P[3]) <= 0 || cross(P[2], P[3], P[0]) <= 0 || cross(P[3], P[0], P[1]) <= 0) return;
      var area = Math.abs(cross(P[0], P[1], P[2]) + cross(P[0], P[2], P[3])) / 2;
      // chọn điểm bắt đầu TL: thử 4 cách, chọn tỉ lệ cạnh khớp mẫu nhất; nếu hòa (vuông / lệch 180) thì ưu tiên điểm "cao-trái" nhất
      var ung = [];
      for (var s = 0; s < 4; s++) {
        var Q = [P[s], P[(s + 1) % 4], P[(s + 2) % 4], P[(s + 3) % 4]];
        var top = dai(Q[0], Q[1]), right = dai(Q[1], Q[2]), bot = dai(Q[2], Q[3]), left = dai(Q[3], Q[0]);
        if (top < 4 || right < 4 || bot < 4 || left < 4) return;
        var tl = (top + bot) / (left + right);
        var loi = Math.abs(Math.log(tl / tiLe));
        var song = Math.max(Math.abs(Math.log(top / bot)), Math.abs(Math.log(left / right)));
        ung.push({ Q: Q, loi: loi, song: song, ts: Q[0][0] + Q[0][1] });
      }
      ung.sort(function (u, v) { return u.loi - v.loi; });
      var gan = ung.filter(function (u) { return u.loi < ung[0].loi + 0.08; }); gan.sort(function (u, v) { return u.ts - v.ts; });
      var chon = gan[(xoay || 0) % gan.length];
      if (chon.loi > 0.30 || chon.song > 0.45) return;
      var co = 1;
      if (tiLeCo) {          // cỡ ô đen so với chiều rộng khung 4 neo phải gần như của mẫu
        var rong = (dai(chon.Q[0], chon.Q[1]) + dai(chon.Q[3], chon.Q[2])) / 2, lc = Math.abs(Math.log(((smin + smax) / 2 / rong) / tiLeCo));
        if (lc > 0.55) return; co = Math.exp(-2.5 * lc);
      }
      var diem = Math.sqrt(area / dienTichAnh) * co * Math.exp(-5 * chon.loi) * Math.exp(-2 * chon.song) * (smin / smax);
      if (!best || diem > best.diem) best = { pts: chon.Q, diem: diem, loi: chon.loi, kichThuoc: (smin + smax) / 2, phuongAn: gan.map(function (u) { return u.Q; }) };
    }
    for (var i = 0; i < idx.length; i++) for (var j = i + 1; j < idx.length; j++) for (var k = j + 1; k < idx.length; k++) for (var l = k + 1; l < idx.length; l++) xet(idx[i], idx[j], idx[k], idx[l]);
    return best;
  }

  function tiLeCoNeo(mau) {      // cỡ ô đen / chiều rộng khung neo theo mẫu (null nếu mẫu không khai báo)
    var n = mau.neo; if (n && n.coTD) return n.coTD; if (!(n && n.exp && n.ref)) return null;
    var e = n.exp, rw = n.ref[0], rh = n.ref[1], co = 0;
    e.forEach(function (d) { co += Math.sqrt((d.w * rw) * (d.h * rh)) / 4; });
    var rong = (Math.hypot((e[1].x - e[0].x) * rw, (e[1].y - e[0].y) * rh) + Math.hypot((e[2].x - e[3].x) * rw, (e[2].y - e[3].y) * rh)) / 2;
    return co / rong;
  }
  function tiLeKhungNeo(mau) {
    var n = mau.neo;
    if (n && n.exp && n.ref) {
      var e = n.exp, rw = n.ref[0], rh = n.ref[1];
      var top = Math.hypot((e[1].x - e[0].x) * rw, (e[1].y - e[0].y) * rh), bot = Math.hypot((e[2].x - e[3].x) * rw, (e[2].y - e[3].y) * rh);
      var left = Math.hypot((e[3].x - e[0].x) * rw, (e[3].y - e[0].y) * rh), right = Math.hypot((e[2].x - e[1].x) * rw, (e[2].y - e[1].y) * rh);
      return (top + bot) / (left + right);
    }
    return 1420 / 2050;
  }

  /** Tìm 4 ô đen trên ảnh xám (gray, w x h). Dùng cho cả xem trước (ảnh nhỏ) lẫn chấm thật. Trả {pts (tọa độ ảnh gốc), ...} hoặc null. */
  function timBonNeo(gray, w, h, mau, opt) {
    opt = opt || {};
    var t = thuNho(gray, w, h, opt.canh || 900);
    var cands = timOVuongDen(t.g, t.w, t.h);
    var kq = chon4Neo(cands, tiLeKhungNeo(mau), opt.xoay || 0, t.w * t.h, tiLeCoNeo(mau));
    if (!kq) return { pts: null, soUngVien: cands.length };
    var pts = kq.pts.map(function (p) { return [p[0] * t.k, p[1] * t.k]; });
    var pa = kq.phuongAn.map(function (Q) { return Q.map(function (p) { return [p[0] * t.k, p[1] * t.k]; }); });
    return { pts: pts, kichThuoc: kq.kichThuoc * t.k, diem: kq.diem, soUngVien: cands.length, phuongAn: pa };
  }
  /** Tinh chỉnh tâm 4 ô đen trên ảnh gốc độ phân giải cao (trung bình có trọng số trên vùng quanh tâm). */
  function tinhChinhNeo(gray, w, h, pts, kt) {
    var r = Math.max(8, Math.round(kt * 1.6)), out = [];
    for (var i = 0; i < 4; i++) {
      var cx = Math.round(pts[i][0]), cy = Math.round(pts[i][1]);
      var x0 = Math.max(0, cx - r), y0 = Math.max(0, cy - r), x1 = Math.min(w, cx + r + 1), y1 = Math.min(h, cy + r + 1);
      var rw = x1 - x0, rh = y1 - y0; if (rw < 6 || rh < 6) { out.push(pts[i]); continue; }
      var roi = new Uint8ClampedArray(rw * rh);
      for (var y = 0; y < rh; y++) for (var x = 0; x < rw; x++) roi[y * rw + x] = gray[(y0 + y) * w + x0 + x];
      var th = otsu(roi, roi.length), bin = new Uint8Array(rw * rh);
      for (var q = 0; q < bin.length; q++) bin[q] = roi[q] <= th ? 1 : 0;
      var cs = thanhPhan(bin, rw, rh), best = null, bd = 1e18;
      for (var c = 0; c < cs.length; c++) {
        var k = cs[c]; if (k.area < 0.5 * kt * kt * 0.5) continue;
        var d = Math.hypot(x0 + k.cx - pts[i][0], y0 + k.cy - pts[i][1]);
        if (k.area > 0.45 * kt * kt && d < bd) { bd = d; best = k; }
      }
      out.push(best && bd < kt ? [x0 + best.cx, y0 + best.cy] : pts[i]);
    }
    return out;
  }

  // ------------------------------------------------------------------ BẺ PHẲNG
  function giaiHePT(A, b) {            // Gauss 8x8
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var mx = i; for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[mx][i])) mx = j;
      var t = A[i]; A[i] = A[mx]; A[mx] = t; var tb = b[i]; b[i] = b[mx]; b[mx] = tb;
      for (j = i + 1; j < n; j++) { var f = A[j][i] / A[i][i]; for (k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) { var s = b[i]; for (j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
    return x;
  }
  /** Ma trận 3x3 (mảng 9) đưa điểm a[i] -> b[i]. */
  function homography(a, b) {
    var A = [], r = [];
    for (var i = 0; i < 4; i++) {
      var x = a[i][0], y = a[i][1], u = b[i][0], v = b[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); r.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); r.push(v);
    }
    var s = giaiHePT(A, r); return [s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], 1];
  }
  /** Bẻ phẳng ảnh xám: ảnh đích 1600x2260; src[i] -> dst[i]. */
  function boPhang(gray, w, h, src, dst) {
    var Hm = homography(dst, src);      // đích -> nguồn
    var out = new Uint8ClampedArray(W * H);
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var d = Hm[6] * x + Hm[7] * y + 1, sx = (Hm[0] * x + Hm[1] * y + Hm[2]) / d, sy = (Hm[3] * x + Hm[4] * y + Hm[5]) / d;
        if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) { out[y * W + x] = 255; continue; }
        var x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, p = y0 * w + x0;
        out[y * W + x] = (gray[p] * (1 - fx) + gray[p + 1] * fx) * (1 - fy) + (gray[p + w] * (1 - fx) + gray[p + w + 1] * fx) * fy;
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ ĐỌC LƯỚI Ô TRÒN
  function tamVongTron(gray, w, h, x1, y1, x2, y2, r) {
    var pad = r * 2, rx1 = Math.max(0, x1 - pad), ry1 = Math.max(0, y1 - pad), rx2 = Math.min(w, x2 + pad), ry2 = Math.min(h, y2 + pad);
    var rw = rx2 - rx1, rh = ry2 - ry1; if (rw <= 0 || rh <= 0) return [];
    var roi = new Uint8ClampedArray(rw * rh);
    for (var y = 0; y < rh; y++) { var o = (ry1 + y) * w + rx1; for (var x = 0; x < rw; x++) roi[y * rw + x] = gray[o + x]; }
    var bin = nguongThichNghi(roi, rw, rh, 1, 12, 8), cs = thanhPhan(bin, rw, rh), out = [], mn = r * 1.15, mx = r * 2.9;
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i]; if (c.w < mn || c.w > mx || c.h < mn || c.h > mx) continue;
      var a = c.w / c.h; if (a < 0.7 || a > 1.4) continue;
      out.push([rx1 + c.cx, ry1 + c.cy]);
    }
    return out;
  }
  /** Port của OMREngine.doc_luoi_o_tron. cells: {"hàng,cột": {cx,cy,score}} cho vẽ kết quả. */
  function docLuoi(gray, bin, w, h, box, soHang, soCot, nhan, theoCot, choPhepTrong, boQua, chiSo) {
    var x1 = Math.trunc(box[0] * w), y1 = Math.trunc(box[1] * h), x2 = Math.trunc(box[2] * w), y2 = Math.trunc(box[3] * h);
    var bx = (x2 - x1) / soCot, by = (y2 - y1) / soHang;
    var r = Math.max(4, Math.trunc(Math.min(bx, by) * 0.32)), lechMax = Math.max(4, Math.trunc(Math.min(bx, by) * 0.36));
    var tams = tamVongTron(gray, w, h, x1, y1, x2, y2, r);
    var rc = Math.max(3, Math.trunc(r * 0.72)), mask = [], area = 0;
    for (var yy = -rc; yy <= rc; yy++) for (var xx = -rc; xx <= rc; xx++) if (xx * xx + yy * yy <= rc * rc) { mask.push([xx, yy]); area++; }
    var ketQua = [], trong = [], trung = [], coTrong = false, coTrung = false, cells = {}, nKhop = 0, nO = 0;
    var ngoai = theoCot ? soCot : soHang, trongV = theoCot ? soHang : soCot;
    for (var i = 0; i < ngoai; i++) {
      if (chiSo && chiSo.indexOf(i) < 0) { ketQua.push(""); continue; }
      var ds = [];
      for (var j = 0; j < trongV; j++) {
        var col = theoCot ? i : j, row = theoCot ? j : i;
        if (boQua && boQua[col] && boQua[col].indexOf(row) >= 0) continue;
        var bcx = Math.trunc(x1 + (col + 0.5) * bx), bcy = Math.trunc(y1 + (row + 0.5) * by), cx = bcx, cy = bcy;
        var bd = 1e18, bi = -1;
        for (var t = 0; t < tams.length; t++) { var d = Math.hypot(tams[t][0] - bcx, tams[t][1] - bcy); if (d < bd) { bd = d; bi = t; } }
        nO++; if (bi >= 0 && bd <= lechMax) { cx = Math.round(tams[bi][0]); cy = Math.round(tams[bi][1]); nKhop++; }
        var score = 0, dark = 0;
        if (cy - rc >= 0 && cy + rc + 1 <= h && cx - rc >= 0 && cx + rc + 1 <= w) {
          var sg = 0, sb = 0;
          for (var m = 0; m < mask.length; m++) { var p = (cy + mask[m][1]) * w + cx + mask[m][0]; sg += gray[p]; sb += bin[p]; }
          dark = (255 - sg / area) / 255; var br = sb / area;
          score = Math.max(dark, 0.55 * dark + 0.45 * br);
        }
        ds.push([score, dark, j]);
        cells[row + "," + col] = { cx: cx, cy: cy, score: score };
      }
      if (!ds.length) { ketQua.push(""); continue; }
      ds.sort(function (a, b) { return b[0] - a[0]; });
      var maxS = ds[0][0], maxDark = ds[0][1], maxIdx = ds[0][2], secS = ds.length > 1 ? ds[1][0] : 0;
      var nbg = Math.max(1, Math.trunc(ds.length / 2)), bg = 0;
      for (var q = ds.length - nbg; q < ds.length; q++) bg += ds[q][0]; bg /= nbg;
      var k = HE_SO_NGUONG;
      if ((maxS - bg) < 0.115 * k || maxDark < 0.21 * k) {
        ketQua.push(""); if (!choPhepTrong) { coTrong = true; trong.push(i); }
      } else if ((secS - bg) >= 0.105 * k && (maxS - secS) < 0.055) {
        ketQua.push("X"); coTrung = true; trung.push(i);
      } else ketQua.push(nhan[maxIdx]);
    }
    return { kq: ketQua, coTrong: coTrong, coTrung: coTrung, trong: trong, trung: trung, cells: cells, box: [x1, y1, x2, y2], theoCot: theoCot, khop: nKhop, tongO: nO, r: r };
  }

  function nhanSo() { var a = []; for (var i = 0; i < 10; i++) a.push(String(i)); return a; }
  function chuoiCot(kq) { return kq.map(function (d) { return d === "" ? "_" : d; }).join("").replace(/_+$/, ""); }
  function kiemNhayCot(cols) {
    var gap = false, nhay = false;
    for (var i = 0; i < cols.length; i++) { if (cols[i] === "") gap = true; else if (gap) { nhay = true; break; } }
    return nhay ? { s: cols.map(function (v) { return v === "" ? "_" : v; }).join(""), nhay: true } : { s: cols.join(""), nhay: false };
  }

  /** Đọc toàn bộ phiếu từ ảnh đã bẻ phẳng (gray 1600x2260). */
  function docPhieu(warped, mau) {
    var bin = nguongThichNghi(warped, W, H, 2, 15, 12);
    var kq = { sbd: "", md: "", ts: {}, loi: [], bo: [], cells: {}, soCotSBD: mau.sbd ? mau.sbd.cols : 0, soCotMD: mau.md ? mau.md.cols : 0 };
    var nh = nhanSo();
    if (mau.sbd) {
      var a = docLuoi(warped, bin, W, H, mau.sbd.box, 10, mau.sbd.cols, nh, true, true);
      kq.sbd = chuoiCot(a.kq); if (a.coTrung) kq.loi.push("Tô trùng SBD"); else if (kq.sbd.length < mau.sbd.cols || kq.sbd.indexOf("_") >= 0) kq.loi.push("Thiếu cột SBD");
      kq.cells.SBD = a;
    }
    if (mau.md) {
      var b = docLuoi(warped, bin, W, H, mau.md.box, 10, mau.md.cols, nh, true, true);
      kq.md = chuoiCot(b.kq); if (b.coTrung) kq.loi.push("Tô trùng Mã đề"); else if (kq.md.length < mau.md.cols || kq.md.indexOf("_") >= 0) kq.loi.push("Thiếu cột Mã đề");
      kq.cells.MA_DE = b;
    }
    var trungP = [], trongP = [];
    mau.p1.forEach(function (k) {
      var a = docLuoi(warped, bin, W, H, k.box, k.rows, 4, ["A", "B", "C", "D"], false, false);
      a.kq.forEach(function (v, r) { kq.ts[String(k.q0 + r)] = v; });
      a.trung.forEach(function (r) { trungP.push(String(k.q0 + r)); }); a.trong.forEach(function (r) { trongP.push(String(k.q0 + r)); });
      kq.cells[k.key] = a;
    });
    mau.p2.forEach(function (k) {
      var a = docLuoi(warped, bin, W, H, k.box, k.soY, 2, ["Đ", "S"], false, false);
      kq.ts[k.key] = a.kq.map(function (v) { return v === "" ? "_" : v; }).join("").replace(/_+$/, "");
      a.trung.forEach(function (r) { trungP.push("P2_" + k.n + "abcdefghijklmnopqrstuvwxyz"[r]); }); a.trong.forEach(function (r) { trongP.push("P2_" + k.n + "abcdefghijklmnopqrstuvwxyz"[r]); });
      kq.cells[k.key] = a;
    });
    var nhan3 = ["-", ","].concat(nh), boQua3 = { 0: [1], 3: [0, 1] };
    mau.p3.forEach(function (k) {
      var a = docLuoi(warped, bin, W, H, k.box, 12, 4, nhan3, true, true, boQua3);
      var c = kiemNhayCot(a.kq); kq.ts[k.key] = c.s;
      if (a.coTrung) trungP.push(k.key); if (c.s === "") trongP.push(k.key); if (c.nhay) kq.bo.push("Tô nhảy cột " + k.key);
      kq.cells[k.key] = a;
    });
    var kh = 0, tn = 0; Object.keys(kq.cells).forEach(function (k) { kh += kq.cells[k].khop; tn += kq.cells[k].tongO; }); kq.khopLuoi = tn ? kh / tn : 0;
    kq.dsTrong = trongP; kq.dsTrung = trungP;
    if (trungP.length) kq.loi.push("Tô trùng: " + trungP.join(", "));
    if (trongP.length) kq.bo.push("Bỏ trống: " + trongP.join(", "));
    return kq;
  }

  // ------------------------------------------------------------------ CHẤM ĐIỂM (giống bản Windows)
  function tachPA(s, chuanSo) {
    s = String(s || "").trim().toUpperCase(); if (!s) return [];
    var p = s.split(/[\/|]/).map(function (x) { return x.trim(); }).filter(Boolean);
    return chuanSo ? p.map(function (x) { return x.replace(/\./g, ","); }) : p;
  }
  function dungP1(ts, da) { if (da === "*") return true; if (!ts || ts === "X") return false; return tachPA(da, false).indexOf(ts) >= 0; }
  function dungP3(ts, da) {
    if (da === "*") return true; if (!ts || ts.indexOf("_") >= 0 || ts.indexOf("X") >= 0) return false;
    return tachPA(da, true).indexOf(String(ts).trim().toUpperCase().replace(/\./g, ",")) >= 0;
  }
  function demYDungP2(ts, da, soY) {
    var d = String(da || "").trim().toUpperCase().replace(/D/g, "Đ");
    if (d && /^\*+$/.test(d) && (d.length === 1 || d.length === soY)) return soY;
    if (d.length < 4) return 0;
    var t = String(ts || "").trim().toUpperCase().replace(/D/g, "Đ"), n = 0;
    for (var i = 0; i < d.length; i++) if (d[i] === "*" || (i < t.length && t[i] === d[i])) n++;
    return n;
  }
  function diemP2(ts, da, diem, soY) {
    var k = demYDungP2(ts, da, soY); if (k <= 0) return 0;
    var d = String(da || "").trim(), n = (d && /^\*+$/.test(d)) ? soY : d.length;
    if (n === 4) return diem * ({ 1: 0.1, 2: 0.25, 3: 0.5, 4: 1.0 })[k];
    return diem * k / n;
  }
  function soYCau(mau, q) { var s = 4; (mau.p2 || []).forEach(function (k) { if (k.key === q) s = k.soY; }); return s; }
  function diemP2m(ts, da, diem, muc, soY) {
    var k = demYDungP2(ts, da, soY); if (k <= 0) return 0;
    var n = soYTong(da, soY);
    if (n === 4) return (muc && muc.length >= 4) ? muc[k - 1] : diem * ({ 1: 0.1, 2: 0.25, 3: 0.5, 4: 1.0 })[k];
    if (muc && muc.length === n) return muc[k - 1];
    return diem * k / n;
  }
  function soYTong(da, soY) { var d = String(da || "").trim(); return (d && /^\*+$/.test(d)) ? soY : d.length; }
  /** bang: {khóa câu: [đáp án đúng, điểm câu, mức điểm P2|null]} như bản Windows. Trả điểm từng phần + câu nào đúng. */
  function chamDiem(ts, bang, mau) {
    var d1 = 0, d2 = 0, d3 = 0, dung = {}, diemCau = {};
    Object.keys(bang || {}).forEach(function (q) {
      var e = bang[q], da = e[0], dc = +e[1] || 0, muc = e[2], v = 0;
      if (q.indexOf("P2_") === 0) {
        var soY = soYCau(mau, q); v = diemP2m(ts[q], da, dc, muc, soY); d2 += v;
        dung[q] = demYDungP2(ts[q], da, soY) === soYTong(da, soY);
      } else if (q.indexOf("P3_") === 0) { dung[q] = dungP3(ts[q], da); if (dung[q]) { v = dc; d3 += v; } }
      else { dung[q] = dungP1(ts[q], da); if (dung[q]) { v = dc; d1 += v; } }
      diemCau[q] = Math.round(v * 10000) / 10000;
    });
    var r = function (x) { return Math.round(x * 100) / 100; };
    return { p1: r(d1), p2: r(d2), p3: r(d3), tong: r(d1 + d2 + d3), dung: dung, diemCau: diemCau };
  }
  /** Đọc đáp án dạng chữ:  MD 0104 / P1: ABCD.. / P2: ĐSSĐ ĐĐSS / P3: 4,95; 18; 9,3|9,33 */
  function docDapAn(text, d) {
    d = d || { p1: 0.25, p2: 1, p3: 0.5 };
    var out = {}, cur = null;
    String(text || "").split(/\r?\n/).forEach(function (line) {
      line = line.trim(); if (!line) return;
      var m = /^(?:MD|M\u00c3\s*\u0110\u1ec0|MA\s*DE|M\u00e3\s*\u0111\u1ec1)\s*[:\-]?\s*(\S+)$/i.exec(line);
      if (m) { cur = out[m[1]] = {}; return; }
      if (!cur) return;
      var p = /^(P[123])\s*[:\-]\s*(.*)$/i.exec(line); if (!p) return;
      var kind = p[1].toUpperCase(), body = p[2].trim();
      if (kind === "P1") { var s = body.replace(/[^A-Da-d*]/g, "").toUpperCase(); for (var i = 0; i < s.length; i++) cur[String(i + 1)] = [s[i], d.p1, null]; }
      else if (kind === "P2") { body.split(/[\s,;]+/).filter(Boolean).forEach(function (v, i) { cur["P2_" + (i + 1)] = [v.toUpperCase().replace(/D/g, "\u0110"), d.p2, null]; }); }
      else { body.split(/;/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (v, i) { cur["P3_" + (i + 1)] = [v.toUpperCase().replace(/\./g, ","), d.p3, null]; }); }
    });
    return out;
  }

  // ------------------------------------------------------------------ CHẤM MỘT ẢNH
  /** gray: ảnh xám gốc (w x h). Trả {ok, warped, kq, pts, thongBao}. opt.xoay: 0..3 */
  function chamAnh(gray, w, h, mau, opt) {
    opt = opt || {};
    var neo = mau.neo, res = { ok: false, warped: null, kq: null, pts: null, thongBao: "" };
    var warped;
    if (mau.khongNeo || !neo) {
      var small = thuNho(gray, w, h, 1e9);
      warped = boPhang(gray, w, h, [[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], [[0, 0], [W - 1, 0], [W - 1, H - 1], [0, H - 1]]);
      res.ok = true;
    } else {
      var f = opt.pts ? { pts: opt.pts, kichThuoc: opt.kichThuoc || Math.max(w, h) * 0.02 } : timBonNeo(gray, w, h, mau, { xoay: opt.xoay, canh: 1000 });
      if (!f || !f.pts) { res.thongBao = "Không thấy đủ 4 ô đen ở 4 góc. Hãy chụp lại, thấy rõ cả 4 ô đen."; return res; }
      var pa = (!opt.pts && f.phuongAn && f.phuongAn.length > 1) ? f.phuongAn.slice(0, 4) : [f.pts], best = null;
      for (var pi = 0; pi < pa.length; pi++) {
        var pp = opt.pts ? f.pts : tinhChinhNeo(gray, w, h, pa[pi], f.kichThuoc);
        var wp = boPhang(gray, w, h, pp, neo.dst), kk = docPhieu(wp, mau);
        if (!best || kk.khopLuoi > best.kk.khopLuoi + 1e-9) best = { pp: pp, wp: wp, kk: kk };
        if (kk.khopLuoi > 0.8) break;        // đã khớp rõ ràng, khỏi thử tiếp
      }
      res.pts = best.pp; res.ok = true; res.warped = best.wp; res.kq = best.kk; return res;
    }
    res.warped = warped; res.kq = docPhieu(warped, mau);
    return res;
  }

  /** Tự nhận mẫu phiếu: thử lần lượt các mẫu (mẫu ưu tiên trước), chọn mẫu có lưới ô tròn khớp nhất. */
  function chamTuDong(gray, w, h, dsMau, uu) {
    var thuTu = [], i; if (uu >= 0 && uu < dsMau.length) thuTu.push(uu); for (i = 0; i < dsMau.length; i++) if (i !== uu) thuTu.push(i);
    var best = null;
    for (var t = 0; t < thuTu.length; t++) {
      i = thuTu[t]; if (!dsMau[i].neo) continue;
      var r = chamAnh(gray, w, h, dsMau[i], {}); if (!r.ok) continue;
      if (r.kq.khopLuoi > 0.85) return { i: i, r: r };
      var diem = r.kq.khopLuoi + (i === uu ? 0.12 : 0);
      if (!best || diem > best.diem) best = { i: i, r: r, diem: diem };
    }
    if (!best && dsMau[uu] && !dsMau[uu].neo) best = { i: uu, r: chamAnh(gray, w, h, dsMau[uu], {}) };
    return best;
  }
  /** Tìm 4 ô đen (xem trước camera) cho nhiều mẫu cùng lúc: chỉ tìm ứng viên 1 lần. */
  function timBonNeoDs(gray, w, h, dsMau, canh, uu) {
    var t = thuNho(gray, w, h, canh || 640), cands = timOVuongDen(t.g, t.w, t.h), best = null;
    dsMau.forEach(function (m, i) {
      if (!m.neo) return;
      var kq = chon4Neo(cands, tiLeKhungNeo(m), 0, t.w * t.h, tiLeCoNeo(m)); if (!kq) return;
      if (!best || (i === uu && best.i !== uu) || (best.i !== uu && kq.diem > best.diem)) best = { i: i, diem: kq.diem, pts: kq.pts.map(function (p) { return [p[0] * t.k, p[1] * t.k]; }) };
    });
    return best;
  }
  var API = {
    W: W, H: H, chuanHoaMau: chuanHoaMau, rgbaToGray: rgbaToGray, thuNho: thuNho, timBonNeo: timBonNeo, tinhChinhNeo: tinhChinhNeo,
    boPhang: boPhang, docPhieu: docPhieu, chamTuDong: chamTuDong, timBonNeoDs: timBonNeoDs, chamAnh: chamAnh, chamDiem: chamDiem, docDapAn: docDapAn,
    datHeSoNguong: function (k) { HE_SO_NGUONG = Math.max(0.5, Math.min(3, +k || 1)); },
    _t: { nguongThichNghi: nguongThichNghi, thanhPhan: thanhPhan, timOVuongDen: timOVuongDen, chon4Neo: chon4Neo, homography: homography, docLuoi: docLuoi, tiLeKhungNeo: tiLeKhungNeo }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.DVK = API;
})(typeof window !== "undefined" ? window : this);
