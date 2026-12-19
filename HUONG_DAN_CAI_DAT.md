# Hướng dẫn đưa trang web đánh giá lên mạng & tự nhận kết quả về Google Sheets

Bộ file đã sẵn sàng gồm:
- `index.html` — Trang web đánh giá tối ưu cho người không rành IT (Việt hóa, tự lưu nháp, render Markdown đẹp, nộp bài 1 bấm, tự đọc dữ liệu từ `questions.json`).
- `questions.json` — File dữ liệu 120 câu hỏi tách riêng để dễ cập nhật.
- `google-apps-script.gs` — Đoạn mã nhận kết quả tự động vào Google Sheets **và có sẵn nút xuất file `human_ratings*.json` y chang mẫu gốc**.
- `export_from_csv.py` — Script Python dự phòng để tách file CSV tải từ Google Sheets ra các file `human_ratings*.json` hàng loạt.

---

## Bước 1: Tạo Google Sheet nhận kết quả (~2 phút)

1. Mở trình duyệt và tạo một bảng tính mới tại: https://sheets.new (đặt tên tùy ý, ví dụ: `SplitSecret Human Eval`).
2. Trên thanh menu của Google Sheets, chọn **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa toàn bộ đoạn code mặc định (`function myFunction() {}`) trong trình soạn thảo.
4. Mở file `google-apps-script.gs`, copy **toàn bộ nội dung** và dán vào Apps Script, sau đó bấm **Lưu** (`Ctrl + S`).
5. Bấm nút **Triển khai (Deploy)** ở góc trên bên phải → chọn **Tùy chọn triển khai mới (New deployment)**.
6. Bấm biểu tượng bánh răng cạnh mục *Chọn loại (Select type)* → chọn **Ứng dụng web (Web app)**.
7. Cấu hình chính xác 2 mục sau:
   - **Thực thi với tư cách (Execute as):** `Tôi (Me)`
   - **Người có quyền truy cập (Who has access):** `Bất kỳ ai (Anyone)`
8. Bấm **Triển khai (Deploy)** → bấm **Ủy quyền truy cập (Authorize access)** → chọn tài khoản Google của bạn.
   > **Lưu ý:** Nếu Google hiện màn hình cảnh báo *"Google chưa xác minh ứng dụng này"*, đây là bình thường với script tự viết. Bạn bấm **Nâng cao (Advanced)** → bấm **Đi tới Dự án... (không an toàn)** → bấm **Cho phép (Allow)**.
9. Copy đường link **URL ứng dụng web** (có dạng `https://script.google.com/macros/s/AKfycb.../exec`).
   - *Mẹo kiểm tra:* Dán link này lên tab trình duyệt mới, nếu hiện `{"ok":true,"service":"SplitSecret Human Evaluation Receiver",...}` là đã chạy thành công!

---

## Bước 2: Gắn link Google Sheets vào trang web (~30 giây)

1. Mở file `index.html` bằng Notepad / VS Code.
2. Tìm dòng `const SUBMIT_ENDPOINT = "";` (nhấn `Ctrl + F` gõ `SUBMIT_ENDPOINT`).
3. Dán đường link vừa copy ở Bước 1 vào giữa dấu ngoặc kép, ví dụ:
   ```js
   const SUBMIT_ENDPOINT = "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxx/exec";
   ```
4. Lưu file `index.html` lại (`Ctrl + S`).

---

## Bước 3: Đưa web lên mạng miễn phí để gửi link cho người chấm (~1 phút)

### Cách 1: Netlify Drop (Nhanh nhất, chỉ kéo thả)
1. Tạo một thư mục tạm (ví dụ `web-danh-gia`) và **chỉ copy duy nhất file `index.html`** vào trong đó.
2. Truy cập https://app.netlify.com/drop (có thể đăng nhập miễn phí bằng Google/GitHub để link tồn tại vĩnh viễn).
3. Kéo thả thư mục `web-danh-gia` vào ô thả file trên trang.
4. Sau vài giây, Netlify sẽ cấp cho bạn một đường link dạng `https://ten-trang.netlify.app` (bạn có thể đổi tên link trong *Site configuration* → *Change site name*).
5. Gửi đường link đó qua Zalo / Messenger / Email cho người chấm là xong!

### Cách 2: GitHub Pages (Nếu bạn đã có GitHub)
1. Tạo 1 repository public mới trên GitHub và tải file `index.html` lên.
2. Vào **Settings** → **Pages** → ở mục *Branch* chọn `main` (`/root`) → bấm **Save**.
3. Chờ ~1 phút sẽ có link `https://<username>.github.io/<repo>/`.

---

## Bước 4: Kiểm tra thử & Xem kết quả

1. Mở link web bạn vừa triển khai, nhập tên thử (ví dụ `Test 1`), chấm thử 1–2 câu rồi bấm **Nộp kết quả** → **Vẫn nộp...**.
2. Quay lại Google Sheet của bạn: tab **`KetQuaDanhGia_120`** sẽ tự động được tạo với đầy đủ các cột:
   - `ThoiGianGui (VN)`, `Session ID`, `TenNguoiCham`, `Rater ID`, `SoCauDaCham`, `TongSoCau`
   - 120 cột điểm từ `HE-001` đến `HE-120` (tiện tính trung bình / kiểm tra độ đồng thuận ngay trên Sheet hoặc tải Excel/CSV).
   - Cột cuối cùng `Raw JSON`: chứa đúng định dạng JSON gốc (`human_ratings.json`) để đưa thẳng vào script phân tích Python nếu cần.
3. Sau khi test xong, bạn chỉ cần xóa dòng `Test 1` trong Google Sheet đi là sẵn sàng gửi cho người chấm thật!

---

## Bước 5: Xuất file `human_ratings.json` y chang mẫu gốc `annotate.html`

Cả **3 nơi xuất** (trên Google Sheets, tải từ web, hoặc chạy script Python) đều cho ra **chính xác định dạng 5 trường và quy tắc đặt tên của `annotate.html`**:

- Tên file: `human_ratings.json` (nếu `rater_id` là `rater_1`) hoặc `human_ratings_<rater_id>.json`.
- Cấu trúc JSON:
  ```json
  {
    "rater_id": "rater_1",
    "exported_at": "2026-12-18T16:00:00.000Z",
    "total_items": 120,
    "rated_count": 120,
    "ratings": {
      "HE-001": 5,
      "HE-002": 2
    }
  }
  ```

### Cách 1: Xuất trực tiếp 1 bấm ngay trong Google Sheets (Nhanh nhất)
1. Tải lại (`F5`) trang Google Sheet của bạn.
2. Trên thanh menu sẽ xuất hiện mục **`SplitSecret Export`** → bấm **`Tai file human_ratings*.json (y chang mau goc)`**.
3. Chọn **Tải** từng người hoặc bấm **Tải tất cả file JSON** là xong!

### Cách 2: Tải CSV từ Google Sheets rồi tách hàng loạt bằng Python
1. Trong Google Sheets, vào **Tệp (File)** → **Tải xuống (Download)** → **Giá trị được phân tách bằng dấu phẩy (.csv)**.
2. Chạy lệnh:
   ```bash
   python export_from_csv.py KetQuaDanhGia_120.csv --out ./exported_ratings
   ```
   Tất cả file `human_ratings*.json` chuẩn gốc sẽ nằm gọn trong thư mục `exported_ratings/`.

> **Mẹo hữu ích:** Nếu người chấm lỡ sửa lại điểm và bấm **Nộp kết quả** lần nữa trên cùng máy đó, Google Sheet sẽ tự **cập nhật đè vào đúng dòng cũ** của họ (theo `Session ID`) chứ không bị tạo dòng trùng lặp.
