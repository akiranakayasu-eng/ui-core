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
  // frameless (F01-F03): at rest no fill and a transparent 1px border; hover shows a fill without moving anything; the \u25be tab is always visible on a choice
  const look = (id) => q(id).evaluate((e) => { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return { bg: c.backgroundColor, bc: c.borderTopColor, bw: parseFloat(c.borderTopWidth), sh: c.boxShadow, txt: e.textContent, h: r.height, x: r.x, y: r.y, w: r.width }; });
  const clear = (c) => /rgba\(\d+, \d+, \d+, 0\)|transparent/.test(c);
  const a = await look('ctl-action'), t0 = await look('ctl-toggle'), c = await look('ctl-choice');
  for (const [n, l] of [['action', a], ['toggle', t0], ['choice', c]]) {
    if (!clear(l.bg) || !clear(l.bc) || l.bw < 1 || l.sh !== 'none') bad.push(`${scheme}: ${n} must be frameless and fill-less at rest with a transparent 1px border (${l.bg} | ${l.bc} | ${l.bw} | ${l.sh})`);
  }
  if (!c.txt.includes('\u25be') || a.txt.includes('\u25be') || t0.txt.includes('\u25be')) bad.push(`${scheme}: the \u25be tab must be on the choice only`);
  if (a.h < 24 || t0.h < 24 || c.h < 24) bad.push(`${scheme}: a control is shorter than 24px`);
  for (const id of ['ctl-action', 'ctl-choice']) {
    const before = await look(id); await q(id).hover(); await page.waitForTimeout(250); const after = await look(id);
    if (clear(after.bg)) bad.push(`${scheme}: ${id} shows no fill on hover`);
    if (before.x !== after.x || before.y !== after.y || before.w !== after.w || before.h !== after.h) bad.push(`${scheme}: ${id} moves or resizes on hover`);
    await page.mouse.move(2, 2);
  }
  // keyboard focus: a 2px ring
  await q('ctl-action').focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  const ring = await q('ctl-action').evaluate((e) => { const c = getComputedStyle(e); return { s: c.outlineStyle, w: parseFloat(c.outlineWidth) }; });
  if (ring.s === 'none' || ring.w < 2) bad.push(`${scheme}: keyboard focus needs a 2px ring (${ring.s} ${ring.w})`);
  await page.mouse.move(2, 2);
  await q('ctl-toggle').click();
  const t1 = await look('ctl-toggle');
  if (t1.bg === t0.bg || (await q('ctl-toggle').getAttribute('aria-pressed')) !== 'true') bad.push(`${scheme}: toggle on does not change the fill`);
  // text contrast of the toggle when on
  const lum = (s) => { const m = s.match(/\d+(\.\d+)?/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
  const col = await q('ctl-toggle').evaluate((e) => getComputedStyle(e).color);
  const L1 = lum(t1.bg), L2 = lum(col), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
  if (ratio < 4.5) bad.push(`${scheme}: toggle-on text contrast ${ratio.toFixed(2)}:1`);
  await q('ctl-toggle').click();
  // choice: a click opens the list and never switches the value by itself
  const val = () => q('ctl-choice').getAttribute('data-value');
  if ((await val()) !== 'build') bad.push(`${scheme}: start value`);
  await q('ctl-choice').click();
  const opts = await page.locator('[data-testid=ctl-choice-list] [role=option]').count();
  if (opts !== 3) bad.push(`${scheme}: a click should open a list of 3 (got ${opts})`);
  if ((await val()) !== 'build') bad.push(`${scheme}: a click must not switch the value`);
  await q('ctl-choice').click();
  if ((await page.locator('[data-testid=ctl-choice-list]').count()) !== 0) bad.push(`${scheme}: a second click should close the list`);
  await q('ctl-choice').click();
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
console.log('ui-web controls: ok (frameless at rest, hover fill without movement, focus ring, 24px+, toggle-on 4.5:1, a click opens the list and never switches by itself, Alt+↓ opens it, light + dark)');
