import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Gói thành một file HTML để mở được cả khi không có máy chủ.
export default defineConfig({
  base: './',
  // Giờ dựng bản game, để khi đồng bộ biết dữ liệu đến từ bản mới hơn hay cũ hơn.
  define: { __BUILD__: JSON.stringify(Date.now()) },
  plugins: [viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
