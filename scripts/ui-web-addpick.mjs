// "Add panel" list (0.28.0): every row has the panel's monochrome icon and its title in the panel header's title type; "already open" rows stay greyed; the list never moves anything: node scripts/ui-web-addpick.mjs
import { createRequire } from 'node:module';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web add pick: skipped (no playwright)'); process.exit(0); } }
const url = new URL('../apps/ui-test/index.html', import.meta.url).href;
const b = await chromium.launch(); const bad = [];
for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme }); const p = await ctx.newPage();
  await p.goto(url); await p.waitForFunction(() => window.__test && window.__test.layout);
  const area = p.locator('.uw-area').first();
  await area.locator('.uw-more-btn:not(.uw-kind-btn)').click();
  await p.locator('.uw-more[open] .uw-split-h').click();
  const btn = p.locator('.uw-more[open] .uw-addpick'); if (!(await btn.isVisible())) bad.push(`${theme}: the panel picker is not shown after choosing a direction`);
  const menuBefore = await p.locator('.uw-more[open] .uw-controls').boundingBox();
  const rowTop = await p.locator('.uw-more[open] .uw-split-h').boundingBox();
  await btn.click();
  const rows = await p.$$eval('.uw-more[open] .uw-addpick-opt', (els) => els.map((e) => { const cs = getComputedStyle(e), ic = e.querySelector('.uw-ico'), t = e.querySelector('.uw-addpick-title'); return { v: e.dataset.value, disabled: e.disabled, ico: (ic?.textContent || '').trim(), filter: ic ? getComputedStyle(ic).filter : '', family: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight, color: cs.color, h: Math.round(e.getBoundingClientRect().height), title: (t?.textContent || '').trim() }; }));
  const head = await p.$eval('.uw-area .uw-tab.active', (e) => { const cs = getComputedStyle(e); return { family: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight, color: cs.color }; });
  if (rows.length < 3) bad.push(`${theme}: only ${rows.length} rows`);
  for (const r of rows) {
    if (!r.ico) bad.push(`${theme}: ${r.v} has no icon`); if (!/grayscale\(1\)/.test(r.filter)) bad.push(`${theme}: ${r.v} icon is not monochrome (${r.filter})`);
    if (r.family !== head.family || r.size !== head.size || r.weight !== head.weight) bad.push(`${theme}: ${r.v} type differs from the header title (${r.family}/${r.size}/${r.weight} vs ${head.family}/${head.size}/${head.weight})`);
    if (!r.disabled && r.color !== head.color) bad.push(`${theme}: ${r.v} colour differs from the header title (${r.color} vs ${head.color})`);
    if (r.disabled && r.color === head.color) bad.push(`${theme}: ${r.v} (already open) is not greyed`);
    if (r.h < 24) bad.push(`${theme}: ${r.v} row is ${r.h}px (<24)`);
  }
  if (!rows.some((r) => r.disabled)) bad.push(`${theme}: no "already open" row in the list`);
  if (new Set(rows.map((r) => r.h)).size > 1) bad.push(`${theme}: row heights differ ${[...new Set(rows.map((r) => r.h))]}`);
  const rowTop2 = await p.locator('.uw-more[open] .uw-split-h').boundingBox();
  if (Math.round(rowTop.y) !== Math.round(rowTop2.y) || Math.round(rowTop.x) !== Math.round(rowTop2.x)) bad.push(`${theme}: the direction buttons moved when the list opened`);
  void menuBefore;
  const n0 = await p.locator('.uw-area').count();
  await p.locator('.uw-more[open] .uw-addpick-opt:not([disabled])').first().click(); await p.waitForTimeout(300);
  if ((await p.locator('.uw-area').count()) !== n0 + 1) bad.push(`${theme}: choosing a row did not add a panel`);
  await ctx.close();
}
await b.close();
if (bad.length) { console.error('ui-web add pick FAILED', bad); process.exit(1); }
console.log('ui-web add pick: ok (icon + title per row, header title type and colour, already-open rows greyed, equal row heights, nothing moves, light + dark)');
