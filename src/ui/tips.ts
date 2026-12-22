import type { Step } from '../engine/types';

/** Mỗi kiểu bước có một mẹo, chỉ hiện lần đầu gặp. */
export const TIPS: Record<Step['kind'], string> = {
  talk: 'Kéo trong cảnh để nhìn quanh. Chọn một câu rồi bấm Chốt, nhân vật sẽ đáp lại. Lý do cho điểm nằm ở cuối màn.',
  decide: 'Đã chốt thì không đổi được trong lượt này. Cuối màn bạn có thể thử lại từ bất kỳ bước nào.',
  inspect: 'Bấm các ghim trong cảnh để xem. Những gì đã mở sẽ nằm trong Sổ tay ở các bước sau.',
  calc: 'Nhập số ở ô cạnh nút Chốt. Dấu phẩy hay dấu chấm đều được. Nếu thiếu số liệu, mở Sổ tay.',
  rank: 'Bấm từng việc theo thứ tự bạn muốn làm, ngay trên ghim cũng được. Mũi tên để đổi chỗ.',
  classify: 'Mở Sổ tay phía trên để xem lại các nguồn trước khi xếp.',
  recommend: 'Các phần mở lần lượt. Bấm vào tên phần bất kỳ để quay lại sửa trước khi chốt.',
};
