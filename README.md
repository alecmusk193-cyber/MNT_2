# MNT 2

Game 3D chạy trên trình duyệt để luyện Management Trainee và Management Consulting. Mỗi hướng có một nhiệm vụ trọn vẹn, ước tính 5 đến 8 phút.

| Màn | Bạn là ai | Bạn luyện gì |
|---|---|---|
| **Ca chiều ở Hạt Nắng** (MT) | Trưởng ca một siêu thị khu phố lúc 16:30 thứ Sáu | Quan sát, xếp ưu tiên, chia việc, cân chỉ tiêu với an toàn của khách, phản ứng khi có tin mới, bàn giao |
| **Mây Trắng giặt gì mà lỗ?** (Consulting) | Tư vấn viên của một chuỗi giặt ủi | Làm rõ đề bài, chọn 4 trong 7 nguồn dữ liệu, tách sự thật khỏi giả thuyết, tính đóng góp mỗi đơn, chốt và bảo vệ khuyến nghị |

Cửa hàng, nhân vật, số liệu và quy định trong game đều là hư cấu.

## Chạy

Cần Node 20.19 trở lên.

```bash
npm install
npm run dev        # mở địa chỉ hiện ra trong terminal
```

`npm run build` tạo một file duy nhất `dist/index.html`. Mở thẳng file này bằng trình duyệt cũng chơi được, không cần máy chủ.

- Vào màn: bấm vào toà nhà trong phố, hoặc nút **Bắt đầu** trên thẻ nhiệm vụ.
- Bản 2D: bấm **Xem bản 2D** ở góc trên, hoặc thêm `?view=2d` vào địa chỉ. Game tự chuyển sang 2D khi trình duyệt không có WebGL, khi WebGL bị ngắt giữa chừng, hoặc khi 3D chạy quá chậm.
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
| `src/content` | Hai nhiệm vụ dạng JSON: lời thoại, số liệu, lựa chọn, điểm và lý do |
| `src/engine` | Điều kiện rẽ nhánh, chấm điểm, bản lưu, trạng thái cảnh. Không đụng tới giao diện |
| `src/world` | Cảnh 3D (`world3d`) và sơ đồ 2D (`world2d`) cùng theo hợp đồng trong `view.ts` |
| `src/ui` | Khung nhiệm vụ và màn phản hồi |
| `tests` | Unit test và test chơi trọn màn |

Muốn sửa lời thoại hoặc điểm, chỉ cần sửa JSON rồi chạy `npm test`. Bảng `src/world/layout.ts` giữ mọi vị trí bấm được cho cả 3D lẫn 2D.

## Cách chấm

- Mỗi màn 100 điểm, chia theo kỹ năng. Mỗi dòng điểm luôn đi kèm lý do.
- Nhiều phương án cùng đạt điểm cao. Màn phản hồi cho xem lý do của cả những phương án bạn không chọn.
- Tính sai theo cách nhận ra được vẫn có một phần điểm, và không bị phạt dây chuyền ở các bước sau.
- Ở màn MT, tiếp tục bán hàng đã biết là không an toàn thì tổng điểm tối đa là 50.
