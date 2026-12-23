import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, GoogleAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getFirestore, runTransaction } from 'firebase/firestore/lite';
import type { Cloud } from '../engine/sync';
import { CLOUD, EMULATED, HOSTS } from './config';

/** Trả về null khi chưa có cấu hình, hoặc khi trang đang mở ở nơi không đăng nhập được. */
export const cloudFor = (): Cloud | null => (CLOUD && HOSTS.includes(location.hostname) ? firebaseCloud(CLOUD) : null);

/** Mỗi tài khoản có một tài liệu progress/{uid}, chứa đúng loại mã mà mục chuyển tiến trình xuất ra. */
function firebaseCloud(config: FirebaseOptions): Cloud {
  const app = initializeApp(config), auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver }), db = getFirestore(app);
  if (EMULATED) { connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true }); connectFirestoreEmulator(db, 'localhost', 8080); }
  return {
    watch: (on) => { onAuthStateChanged(auth, (u) => on(u ? (u.email ?? u.displayName ?? 'tài khoản Google') : null, u?.uid)); },
    signIn: async () => {
      // Bộ giả lập nhận tài khoản giả, không mở cửa sổ của Google.
      if (EMULATED) { await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: 'thu', email: 'thu@example.com', email_verified: true }))); return; }
      const google = new GoogleAuthProvider(); google.setCustomParameters({ prompt: 'select_account' }); await signInWithPopup(auth, google);
    },
    signOut: () => signOut(auth),
    update: async (change) => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('signed-out');
      const ref = doc(db, 'progress', uid);
      await runTransaction(db, async (t) => {
        const old = await t.get(ref), code: unknown = old.data()?.code, next = await change(typeof code === 'string' ? code : null);
        if (next !== null) t.set(ref, { code: next, at: Date.now() });
      });
    },
  };
}
