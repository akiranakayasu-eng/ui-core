// Rule BTN2: action, toggle and choice controls look different and behave as specified (ui-test app, real Chromium).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web controls: skipped (no playwright)'); process.exit(0); } }
const browser = await chromium.launch();
const bad = [];
for (const scheme of ['light', 'dark']) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 }, colorScheme: scheme });
  await page.goto(pathToFileURL(path.resolve('apps/ui-test/index.html')).href + '?controls=1');
  await page.waitForSelector('[data-testid=ctl-choice]');
  const q = (id) => page.locator(`[data-testid=${id}]`);
  // kinds
  for (const [id, k] of [['ctl-action', 'action'], ['ctl-toggle', 'toggle'], ['ctl-choice', 'choice']]) {
    if ((await q(id).getAttribute('data-kind')) !== k) bad.push(`${scheme}: ${id} is not ${k}`);
  }
  // looks differ: action/choice raised (shadow), toggle flat; toggle on changes fill; caret only on the choice
  const look = (id) => q(id).evaluate((e) => { const c = getComputedStyle(e); return { bg: c.backgroundColor, sh: c.boxShadow, txt: e.textContent, h: e.getBoundingClientRect().height }; });
  const a = await look('ctl-action'), t0 = await look('ctl-toggle'), c = await look('ctl-choice');
  if (a.sh === 'none' || c.sh === 'none' || t0.sh !== 'none') bad.push(`${scheme}: raised/flat looks wrong (${a.sh} | ${t0.sh} | ${c.sh})`);
  if (!c.txt.includes('▾') || a.txt.includes('▾') || t0.txt.includes('▾')) bad.push(`${scheme}: the ▾ tab must be on the choice only`);
  if (a.h < 24 || t0.h < 24 || c.h < 24) bad.push(`${scheme}: a control is shorter than 24px`);
  await q('ctl-toggle').click();
  const t1 = await look('ctl-toggle');
  if (t1.bg === t0.bg || (await q('ctl-toggle').getAttribute('aria-pressed')) !== 'true') bad.push(`${scheme}: toggle on does not change the fill`);
  // text contrast of the toggle when on
  const lum = (s) => { const m = s.match(/\d+(\.\d+)?/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const col = await q('ctl-toggle').evaluate((e) => getComputedStyle(e).color);
  const L1 = lum(t1.bg), L2 = lum(col), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
  if (ratio < 4.5) bad.push(`${scheme}: toggle-on text contrast ${ratio.toFixed(2)}:1`);
  await q('ctl-toggle').click();
  // choice: click steps
  const val = () => q('ctl-choice').getAttribute('data-value');
  const v0 = await val(); await q('ctl-choice').click(); const v1 = await val();
  if (v0 !== 'build' || v1 !== 'sculpt') bad.push(`${scheme}: click should step build→sculpt (got ${v0}→${v1})`);
  // hold opens the list; picking closes it
  const b = await q('ctl-choice').boundingBox();
  await page.mouse.move(b.x + 10, b.y + 8); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
  const opts = await page.locator('[data-testid=ctl-choice-list] [role=option]').count();
  if (opts !== 3) bad.push(`${scheme}: hold should open a list of 3 (got ${opts})`);
  if ((await val()) !== 'sculpt') bad.push(`${scheme}: a hold must not also step`);
  await page.locator('[data-testid=ctl-choice-list] [data-value=paint]').click();
  if ((await val()) !== 'paint' || (await page.locator('[data-testid=ctl-choice-list]').count()) !== 0) bad.push(`${scheme}: picking from the list failed`);
  // Alt+ArrowDown opens, Escape closes
  await q('ctl-choice').focus(); await page.keyboard.press('Alt+ArrowDown');
  if ((await page.locator('[data-testid=ctl-choice-list]').count()) !== 1) bad.push(`${scheme}: Alt+↓ should open the list`);
  await page.keyboard.press('Escape');
  if ((await page.locator('[data-testid=ctl-choice-list]').count()) !== 0) bad.push(`${scheme}: Escape should close the list`);
  await page.close();
}
await browser.close();
assert.deepEqual(bad, [], 'controls: ' + bad.join(' / '));
console.log('ui-web controls: ok (3 kinds differ in look, 24px+, toggle-on 4.5:1, click steps, hold / Alt+↓ opens list, light + dark)');
