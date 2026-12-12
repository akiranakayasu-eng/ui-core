// Takes screenshots of packages/ui-web/demo.html (dark and light). Usage:
//   node scripts/ui-web-shots.mjs <ui-web dir> <wasm file> <out prefix>
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const [dir, wasm, prefix] = process.argv.slice(2);
const { chromium } = (() => { try { return createRequire(import.meta.url)('playwright'); } catch { return createRequire('/opt/node-tools/x.js')('playwright'); } })();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const f = u.pathname === '/ui_core_wasm.wasm' ? wasm : path.join(dir, u.pathname);
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch();
for (const theme of ['dark', 'light']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, colorScheme: theme, deviceScaleFactor: 1 });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/demo.html?theme=${theme}`);
  await page.waitForFunction(() => document.title === 'ready');
  await page.screenshot({ path: `${prefix}-${theme}.png` });
  // hover + open the area menu for the second picture
  await page.hover('.uw-tab:not(.active)').catch(() => {});
  await page.locator('.uw-more > summary').first().click();
  await page.screenshot({ path: `${prefix}-${theme}-menu.png` });
  if (errs.length) console.log('page errors', errs);
  await page.close();
}
await browser.close(); server.close();
