# Chấm thi DVK-TestPro Mobile (bản thử)

Chạy ngay trong trình duyệt điện thoại (Chrome/Safari), không cài app, ảnh không gửi đi đâu.

## Đưa lên mạng (1 lần)
1. Trong repo `chamthidvk.github.io`, tạo thư mục `cham/`.
2. Chép vào đó: `index.html`, `omr_core.js`, `mau_web.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`.
3. Mở `https://chamthidvk.github.io/cham/` bằng điện thoại. Camera chỉ hoạt động khi có https (GitHub Pages có sẵn).
4. Chrome: menu ⋮ → "Thêm vào màn hình chính" để có biểu tượng như app.

## Dùng
1. Tab **Cài đặt**: chọn mẫu phiếu (hoặc nạp file mẫu `.json` của bản Windows), dán đáp án, nhập điểm mỗi câu, (tuỳ chọn) danh sách thí sinh, bấm Lưu.
2. Tab **Chấm**: bấm Mở camera, đưa 4 ô vuông đen vào khung. Đủ 4 ô và giữ yên khoảng 1 giây thì tự chụp và chấm. Hoặc bấm "Chụp ngay" / "Chọn ảnh".
3. Xanh lá = đúng, đỏ = sai, vàng = đáp án đúng, xanh dương = đã đọc. Bấm "Lưu & chấm tiếp".
4. Tab **Kết quả**: xem danh sách, bấm một dòng để sửa SBD, "Xuất Excel/CSV" để lấy file.

## Định dạng đáp án
```
MD 0104
P1: ABCDABCDABCD...          (liền, theo thứ tự câu)
P2: ĐSSĐ SĐSĐ ĐĐSS ...       (mỗi câu một nhóm Đ/S)
P3: 4,95; 18; 9,3|9,33       (mỗi câu cách nhau dấu ;  | = nhiều đáp án chấp nhận)
```
Có nhiều mã đề thì viết nhiều khối `MD ...`.

## Chưa có trong bản thử
Giấy phép/giới hạn 5 máy, nạp file Excel đáp án của bản Windows, xuất .xlsx (hiện xuất CSV mở được bằng Excel), canh theo ô đen phụ.
