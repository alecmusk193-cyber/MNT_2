import { cpSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pickExam } from './player';

// Phát mã nguồn dưới /MNT_2/ như GitHub Pages: "/" là thư mục gốc của repo, còn bản chơi nằm trong docs/.
let server: Server, base = '';
test.beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mnt2-'));
  cpSync('index.html', join(dir, 'index.html'));
  cpSync('dist', join(dir, 'docs'), { recursive: true });
  server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    try {
      if (!path.startsWith('/MNT_2/')) throw new Error();
      const body = readFileSync(join(dir, path.slice(7), path.endsWith('/') ? 'index.html' : ''));
      const type = { png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' }[path.split('.').at(-1)!] ?? 'text/html; charset=utf-8';
      res.writeHead(200, { 'content-type': type }).end(body);
    } catch { res.writeHead(404, { 'content-type': 'text/html' }).end('404'); }
  });
  await new Promise<void>((done) => server.listen(0, done));
  base = `http://localhost:${(server.address() as { port: number }).port}/MNT_2/`;
});
test.afterAll(() => { server.close(); });

for (const path of ['', 'docs/']) test(`GitHub Pages phát từ ${path || 'thư mục gốc'}: game và một đề thi mở được`, async ({ page }) => {
  await page.goto(`${base}${path}`);
  await pickExam(page, 'solve-dam-lay');
  await page.click('[data-key=exam-solve-dam-lay]');
  await page.click('#go');
  await expect(page.locator('#prompt')).toHaveText('Chọn đặc điểm cần theo dõi');
  expect(page.url()).toBe(`${base}docs/`);
});

test('game lỗi lúc khởi động: hiện lỗi và nút 2D mở được game', async ({ page }) => {
  await page.addInitScript(() => { if (!location.search) Object.defineProperty(document, 'getElementById', { value: () => { throw new Error('thử lỗi'); } }); });
  await page.goto(`${base}docs/`);
  await expect(page.locator('.boot')).toContainText('thử lỗi');
  await page.click('#boot-2d');
  await expect(page.locator('[data-key=hall]')).toBeVisible();
});

test('game không chạy và không báo lỗi: sau vài giây vẫn có lối sang 2D', async ({ page }) => {
  await page.route('**/docs/', async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/<script type="module"/, '<script type="text/plain"') }); });
  await page.goto(`${base}docs/`);
  await expect(page.locator('#boot-2d')).toBeVisible({ timeout: 9000 });
});

test('thêm vào màn hình chính: đi từ địa chỉ gốc vẫn đủ tên, icon và mở toàn màn hình', async ({ page, request }) => {
  await page.goto(base);
  await expect(page.locator('[data-key=hall]')).toBeVisible();
  const href = (rel: string) => page.locator(`link[rel="${rel}"]`).evaluate((l) => (l as HTMLLinkElement).href);
  const at = await href('manifest'), m = await (await request.get(at)).json() as { start_url: string; scope: string; display: string; short_name: string; icons: { src: string; sizes: string }[] };
  expect(at).toBe(`${base}docs/app.webmanifest`);
  expect([new URL(m.start_url, at).href, new URL(m.scope, at).href, m.display, m.short_name]).toEqual([`${base}docs/`, `${base}docs/`, 'standalone', 'MNT 2']);
  for (const [src, size] of [...m.icons.map((i) => [new URL(i.src, at).href, parseInt(i.sizes)] as const), [await href('apple-touch-icon'), 180] as const]) {
    const png = await (await request.get(src)).body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], src).toEqual([size, size]);
  }
  // Không có bộ nhớ ngoại tuyến nào giữ lại bản cũ.
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  // Chrome tự báo nếu trang chưa đủ điều kiện để cài.
  const cdp = await page.context().newCDPSession(page);
  expect((await cdp.send('Page.getAppManifest')).errors).toEqual([]);
  expect((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map((x) => x.errorId).filter((x) => x !== 'in-incognito')).toEqual([]);
});
