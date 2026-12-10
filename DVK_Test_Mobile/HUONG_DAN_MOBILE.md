# Chấm thi DVK-TestPro Mobile (bản thử 2)

Chạy trong trình duyệt điện thoại (Chrome/Safari), không cài app. Ảnh xử lý ngay trên máy, không gửi đi đâu.

## Đưa lên mạng (1 lần)
Trong repo `chamthidvk.github.io` tạo thư mục `cham/`, chép vào đó: `index.html`, `app.js`, `omr_core.js`, `xlsx_nhe.js`, `du_lieu.js`, `mau_web.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`. Mở `https://chamthidvk.github.io/cham/` bằng điện thoại. Chrome: menu ⋮ → "Thêm vào màn hình chính".

## Quy trình (4 tab)
1. **Kỳ thi**: (1) chọn mẫu phiếu hoặc nạp thêm file mẫu `.json` của bản Windows; (2) nạp file Excel đáp án (đúng file của bản Windows) hoặc nhập tay; (3) nạp file Excel danh sách thí sinh (không bắt buộc). Có thể tạo nhiều kỳ thi.
2. **Chấm**: mở camera, đưa 4 ô đen vào khung, giữ yên là tự chụp và chấm. Hoặc "Chụp ngay" / "Chọn ảnh". Bật sẵn "Tự nhận mẫu phiếu" nên chụp nhầm loại phiếu vẫn tự chọn lại mẫu.
3. **Bài làm**: danh sách, tìm theo SBD/tên, sắp xếp, thống kê. Bấm một bài để xem ảnh có vòng xanh/đỏ/vàng, sửa SBD, mã đề và từng đáp án (mục "Sửa bài làm"); điểm tự tính lại.
4. **Xuất**: Excel (.xlsx: TongHop, từng lớp, BaiLam), CSV, ảnh đã chấm (.zip), sao lưu/khôi phục kỳ thi (.json).

## Lưu ý
- Dữ liệu lưu trong trình duyệt của máy đang dùng; hãy Xuất/Sao lưu thường xuyên. Xóa dữ liệu trình duyệt sẽ mất bài.
- Chưa có: giấy phép/giới hạn 5 máy, canh theo ô đen phụ.
