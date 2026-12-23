// Tạo bộ icon cho màn hình chính từ một hình trong art/icon: npm run icon -- 3
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const pick = process.argv[2] ?? '1', svg = readFileSync(`art/icon/${pick}.svg`, 'utf8');
// Android cắt icon theo nhiều hình, nên bản "maskable" thu nhỏ phần vẽ vào vùng an toàn ở giữa.
const [head, art] = [svg.slice(0, svg.indexOf('/>') + 2), svg.slice(svg.indexOf('/>') + 2, svg.lastIndexOf('</svg>'))];
const safe = `${head}<g transform="translate(46 46) scale(.82)">${art}</g></svg>`;

const browser = await chromium.launch(), page = await browser.newPage();
for (const [name, size, src] of [['icon-180', 180, svg], ['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-maskable-512', 512, safe]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${src}`);
  writeFileSync(`public/${name}.png`, await page.screenshot());
}
await browser.close();
copyFileSync(`art/icon/${pick}.svg`, 'public/icon.svg');
