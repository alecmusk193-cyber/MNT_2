/** Cấu hình web của Firebase. Đây là thông tin công khai; dữ liệu được bảo vệ bằng đăng nhập và firestore.rules. */
export interface CloudConfig { apiKey: string; authDomain: string; projectId: string; appId: string }

/** Để null thì game không có phần đồng bộ. */
const LIVE: CloudConfig | null = {
  apiKey: 'AIzaSyANFh0wkSeI-syjAwm9TLsY-Y0MMNIGiuM',
  authDomain: 'mnt2-game.firebaseapp.com',
  projectId: 'mnt2-game',
  appId: '1:544611457837:web:2cb63fc5ae861f935851a4',
};

/** Bản dựng để thử với bộ giả lập trên máy: VITE_CLOUD_EMULATOR=1 vite build. */
export const EMULATED = import.meta.env.VITE_CLOUD_EMULATOR === '1';
export const CLOUD: CloudConfig | null = EMULATED ? { apiKey: 'demo', authDomain: 'demo-mnt2.firebaseapp.com', projectId: 'demo-mnt2', appId: 'demo' } : LIVE;
/** Những địa chỉ được phép đăng nhập, giống mục Authorized domains. Tệp mở ngoại tuyến, trang xem trước và máy chủ thử không có ở đây. */
export const HOSTS = [EMULATED ? 'localhost' : 'alecmusk193-cyber.github.io'];
