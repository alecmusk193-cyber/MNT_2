import { defineConfig } from '@playwright/test';

/** Thử đồng bộ với bộ giả lập Firebase chạy trên máy (cần Java và firebase-tools): npm run e2e:cloud. */
export default defineConfig({
  testDir: 'tests/cloud',
  workers: 1,
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4174', launchOptions: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }, contextOptions: { reducedMotion: 'reduce' } },
  webServer: { command: 'VITE_CLOUD_EMULATOR=1 vite build --outDir test-results/emu --emptyOutDir && vite preview --outDir test-results/emu --port 4174 --strictPort', port: 4174, reuseExistingServer: true },
});
