// Real-browser check (headless Chromium, no window): the area menu of ui-web stays inside the window in the left,
// centre, right and bottom areas. node scripts/ui-web-menu-fit.mjs   (skips when Playwright/Chromium is missing)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('ui-web menu fit: skipped (playwright not installed)'); process.exit(0); }
let browser;
try { browser = await chromium.launch(); } catch { console.log('ui-web menu fit: skipped (no chromium)'); process.exit(0); }

const base = new URL('../packages/ui-web/', import.meta.url);
const page_html = `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="/ui-web.css">
<body style="margin:0"><div id="root" style="height:100vh;display:flex"></div><script type="module">
import { createRenderer } from '/render.js';
const t = (id, kind) => ({ id, kind });
const area = (id, kind) => ({ tabs: [t(id, kind)], active: 0, collapsed: false });
const layout = { version: 2, root: { axis: 'v', ratio: 0.8,
  a: { axis: 'h', ratio: 0.15, a: area('t1', 'left'), b: { axis: 'h', ratio: 0.7, a: area('t2', 'centre'), b: area('t3', 'right') } },
  b: area('t4', 'bottom') } };
const core = { kinds: (reg) => reg.map((r) => r.kind), layoutOp: () => null };
const panels = new Map(['left', 'centre', 'right', 'bottom'].map((k) => [k, { title: k, mount(c) { c.textContent = k; } }]));
createRenderer({ core, registry: [...panels.keys()].map((kind) => ({ kind })), panels, root: document.getElementById('root'), layout,
  extraItems: [{ id: 'reset', icon: '\\u21ba', ja: '配置を最初に戻す', en: 'Reset layout', onSelect() {} }] });
</script>`;
const srv = createServer((q, r) => {
  if (q.url === '/') { r.setHeader('content-type', 'text/html;charset=utf-8'); r.end(page_html); return; }
  try {
    const f = q.url.slice(1);
    r.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'text/javascript');
    r.end(readFileSync(new URL(f, base)));
  } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const port = srv.address().port;

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForSelector('.uw-more-btn');
const DOTS = '.uw-more-btn:not(.uw-kind-btn)', KIND = '.uw-kind-btn';
const names = ['left', 'centre', 'right', 'bottom'];
for (const [sel, label] of [[DOTS, 'area menu'], [KIND, 'panel-type menu']]) for (let i = 0; i < 4; i++) {
  await page.locator(sel).nth(i).click();
  await page.waitForFunction(() => document.querySelector('.uw-more[open] > .uw-controls')?.style.left);
  const r = await page.$eval('.uw-more[open] > .uw-controls', (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; });
  assert.ok(r.x >= 0 && r.y >= 0 && r.r <= 1440 && r.b <= 900, `${names[i]} ${label}: menu inside the window ${JSON.stringify(r)}`);
  await page.keyboard.press('Escape');
}
// a small window: the menu scrolls instead of leaving the window
await page.setViewportSize({ width: 700, height: 300 });
await page.$$eval('.uw-controls', (all) => all.forEach((e) => { e.style.left = ''; }));
await page.locator(KIND).nth(3).click();
await page.waitForFunction(() => document.querySelector('.uw-more[open] > .uw-controls')?.style.left);
const small = await page.$eval('.uw-more[open] > .uw-controls', (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; });
assert.ok(small.x >= 0 && small.y >= 0 && small.r <= 700 && small.b <= 300, `small window: menu inside ${JSON.stringify(small)}`);
assert.deepEqual(errors, []);
await browser.close(); srv.close();
console.log('ui-web menu fit: ok (left, centre, right, bottom, small window)');
