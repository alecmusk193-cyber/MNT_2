# MNT 2

Game 3D chạy trên trình duyệt để luyện Management Trainee và Management Consulting. Có bốn nhiệm vụ, mỗi nhiệm vụ ước tính 5 đến 8 phút, phần luyện nhanh khoảng hai phút một vòng, và **phòng thi** để ôn bài test tuyển dụng có tính giờ.

| Màn | Bạn là ai | Bạn luyện gì |
|---|---|---|
| **Ca chiều ở Hạt Nắng** (MT) | Trưởng ca siêu thị khu phố, sáu việc cùng đến lúc 16:30 | Quan sát, xếp ưu tiên, chia việc, cân chỉ tiêu với an toàn của khách, bàn giao |
| **Ai làm sai đơn?** (MT, khó hơn) | Trưởng ca đứng giữa hai nhân viên đổ lỗi cho nhau | Tìm nguyên nhân thay vì tìm người, đối thoại khi căng thẳng, báo cáo công bằng |
| **Mây Trắng giặt gì mà lỗ?** (Consulting) | Tư vấn viên của một chuỗi giặt ủi | Làm rõ đề bài, chọn dữ liệu, tách sự thật khỏi giả thuyết, tính đóng góp mỗi đơn, bảo vệ khuyến nghị |
| **Có nên giặt cho khách sạn?** (Consulting, khó hơn) | Vẫn chuỗi giặt ủi đó, đang muốn mở mảng mới | Ước lượng thị trường, tính hoà vốn, xử lý một hợp đồng hấp dẫn nhưng giá thấp |

Ngoài ra có hồ sơ kỹ năng, lịch sử các lượt, so sánh với một cách chơi mạnh, và thử lại từ một bước bất kỳ mà không đổi điểm lượt chính.

## Phòng thi

Đề tự soạn, mô phỏng dạng thi, không phải đề chính thức của công ty nào. Mỗi đề ghi rõ mô phỏng dạng nào và điều gì chỉ là giả định.

- Đồng hồ cho cả phần hoặc cho từng câu. Tuỳ đề, được quay lại câu trước hoặc không. Tải lại trang không mất bài.
- Không báo đúng sai cho tới khi nộp. Báo cáo có điểm, thời gian từng câu, dạng còn yếu và lời giải.
- Thêm đề: đặt một file JSON vào `src/content/thi`, khai báo trong `src/content/index.ts`, rồi chạy `npm test` để kiểm tra đáp án và dữ liệu.

Cửa hàng, nhân vật, số liệu và quy định trong game đều là hư cấu.

## Chạy

Cần Node 20.19 trở lên.

```bash
npm install
npm run dev        # mở địa chỉ hiện ra trong terminal
```

`npm run build` tạo một file duy nhất `dist/index.html`. Mở thẳng file này bằng trình duyệt cũng chơi được, không cần máy chủ.

- Vào màn: bấm vào toà nhà trong phố, rồi bấm **Nhận ca** hoặc **Nhận case** ở nhiệm vụ muốn chơi.
- Bản 2D: bấm **Xem bản 2D** ở góc trên, hoặc thêm `?view=2d` vào địa chỉ. Game tự chuyển sang 2D khi trình duyệt không có WebGL, khi WebGL bị ngắt giữa chừng, hoặc khi 3D chạy quá chậm.
- Cài đặt (nút ở góc trên): cỡ chữ, âm thanh, giảm chuyển động, mẹo, xoá bài làm. Trên máy tính, phím 1 đến 9 chọn phương án, Enter để chốt.
- Bài làm lưu trong trình duyệt. Tải lại trang là về đúng bước đang làm.

## Test

```bash
npm test                          # chấm điểm, số liệu trong case, bản lưu
npx playwright install chromium   # chỉ cần lần đầu
npm run e2e                       # chơi trọn màn bằng trình duyệt thật
```

## Mã nguồn

| Thư mục | Nội dung |
|---|---|
| `src/content` | Nhiệm vụ và câu luyện nhanh dạng JSON. `extras.ts` giữ phần chỉ thuộc về cảnh, như nét mặt và chỗ đứng |
| `src/engine` | Rẽ nhánh, chấm điểm, cách chơi mạnh, hồ sơ kỹ năng, luyện nhanh, bản lưu, trạng thái cảnh. Không đụng tới giao diện |
| `src/world` | Cảnh 3D (`world3d`) và sơ đồ 2D (`world2d`) cùng theo hợp đồng trong `view.ts` |
| `src/ui` | Các màn hình: phố, bước nhiệm vụ, phản hồi, hồ sơ, luyện nhanh, cài đặt |
| `tests` | Unit test và test chơi trọn màn |

Muốn sửa lời thoại hoặc điểm, chỉ cần sửa JSON rồi chạy `npm test`. Bảng `src/world/layout.ts` giữ mọi vị trí bấm được cho cả 3D lẫn 2D.

## Cách chấm

- Mỗi màn 100 điểm, chia theo kỹ năng. Mỗi dòng điểm luôn đi kèm lý do.
- Nhiều phương án cùng đạt điểm cao. Màn phản hồi cho xem lý do của cả những phương án bạn không chọn.
- Tính sai theo cách nhận ra được vẫn có một phần điểm, và không bị phạt dây chuyền ở các bước sau.
- Mỗi nhiệm vụ có một lằn ranh chặn tổng điểm, kèm lý do: bán hàng đã biết là không an toàn (50), đổ lỗi cho một người rồi không nói lại (70), khuyến nghị ngược với dữ liệu hoặc phạm giới hạn khách đã dặn (74).

## Trang chơi trên web

`docs/` chứa bản đã đóng gói cho GitHub Pages. Sau khi sửa game, chạy `npm run pages` rồi commit.

Icon để thêm game vào màn hình chính nằm trong `art/icon`. Đổi icon bằng `npm run icon -- 3` (số là tên hình), rồi chạy `npm run pages`. Game không lưu bản ngoại tuyến, nên mở lại là có bản mới.

## Đồng bộ giữa các máy

Phần này chỉ hiện khi `src/cloud/config.ts` có cấu hình web của Firebase (thông tin công khai, không phải khoá bí mật). Quy tắc bảo mật nằm ở `firestore.rules`. Thử với bộ giả lập trên máy: `npm run e2e:cloud`, cần Java và `firebase-tools`.
