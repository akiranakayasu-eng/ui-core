// Real-browser check of the drag handles in apps/ui-test (headless, no window): node scripts/ui-test-drag.mjs
// Skips (exit 0) when Playwright or Chromium is not installed.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('ui-test drag: skipped (playwright not installed)'); process.exit(0); }
let browser;
try { browser = await chromium.launch(); } catch (e) { console.log('ui-test drag: skipped (no chromium)'); process.exit(0); }
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(new URL('../apps/ui-test/index.html', import.meta.url).href.replace(/^file:\/\/\//, 'file:///'));
await page.waitForFunction(() => window.__test && window.__test.layout);
const centre = async (el) => { const b = await el.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (el, dx, dy) => {
  const [x, y] = await centre(el);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up();
};
const height = (sel) => page.$eval(sel, (e) => e.getBoundingClientRect().height);

// 1. vertical divider inside the layout (default layout: the right column is split top/bottom)
const vdiv = await page.$('.split.v > .d');
assert.ok(vdiv, 'a vertical split exists');
const path = await vdiv.getAttribute('data-div');
const ratioAt = () => page.evaluate((p) => { let n = window.__test.layout.root; for (const c of p) n = c === 'a' ? n.a : n.b; return n.ratio; }, path);
const topBefore = await page.$eval('.split.v > .cell', (e) => e.getBoundingClientRect().height);
const r0 = await ratioAt();
await drag(vdiv, 0, 90);
const r1 = await ratioAt();
const topAfter = await page.$eval('.split.v > .cell', (e) => e.getBoundingClientRect().height);
assert.ok(r1 > r0 + 0.1, `vertical drag down raises the ratio (${r0} -> ${r1})`);
assert.ok(topAfter > topBefore + 50, `the upper panel gets taller (${topBefore} -> ${topAfter})`);
await drag(await page.$('.split.v > .d'), 0, -150);
assert.ok((await ratioAt()) < r1 - 0.1, 'dragging up lowers it again');

// 2. horizontal divider still works
const hdiv = await page.$('#layout > .split.h > .d');
const hr0 = await page.evaluate(() => window.__test.layout.root.ratio);
await drag(hdiv, -120, 0);
assert.ok((await page.evaluate(() => window.__test.layout.root.ratio)) < hr0 - 0.05, 'horizontal drag still works');

// 3. height of the log
const h0 = await height('#dbg');
await drag(await page.$('#rowdiv'), 0, -100);
const h1 = await height('#dbg');
assert.ok(h1 > h0 + 60, `dragging the bar up makes the log taller (${h0} -> ${h1})`);
await drag(await page.$('#rowdiv'), 0, 300);
assert.ok((await height('#dbg')) < h1 - 100, 'dragging down makes it shorter');
// 4. the area menu: opens, only one at a time, Esc and outside click close it, an action works
const menu = (i) => page.locator('.more > summary').nth(i);
await menu(0).click();
assert.equal(await page.$$eval('.more[open]', (m) => m.length), 1, 'one menu open');
await menu(1).click();
assert.equal(await page.$$eval('.more[open]', (m) => m.length), 1, 'opening another closes the first');
await page.keyboard.press('Escape');
assert.equal(await page.$$eval('.more[open]', (m) => m.length), 0, 'Esc closes the menu');
await menu(0).click();
await page.mouse.click(5, 700);
assert.equal(await page.$$eval('.more[open]', (m) => m.length), 0, 'an outside click closes the menu');
const areasBefore = await page.$$eval('.area', (a) => a.length);
await menu(-1).click();
await page.click('.more[open] button.close');
assert.equal(await page.$$eval('.area', (a) => a.length), areasBefore - 1, 'Close this panel closes the area');
// 4b. the area menu is never clipped by its (narrow) area: fully inside the window, wider than the area is fine
for (const i of [0, 1]) {
  await menu(i).click();
  await page.waitForFunction(() => document.querySelector('.more[open] .mrows')?.style.left);
  const r = await page.$eval('.more[open] .mrows', (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; });
  assert.ok(r.x >= 0 && r.y >= 0 && r.r <= 1280 && r.b <= 800, `area ${i}: menu inside the window ${JSON.stringify(r)}`);
  const clipped = await page.$eval('.more[open] .mrows', (e) => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.x + 10, b.y + 10); return !e.contains(t); });
  assert.equal(clipped, false, `area ${i}: menu is on top, not clipped`);
  await page.keyboard.press('Escape');
}
const steps = () => page.evaluate(() => window.__test.H.steps?.length ?? 0);
// 6. objects: add, move by dragging (one undo step), undo; properties: type a value, reset
await page.evaluate(() => window.__test.run('scene.object.add', {}));
await page.waitForSelector('#vp .obj');
const pos = () => page.$eval('#vp .obj.sel, #vp .obj', (e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
const p0 = await pos();
const ob = await (await page.$('#vp .obj')).boundingBox();
const hs0 = await steps();
await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.mouse.down();
await page.mouse.move(ob.x + ob.width / 2 + 120, ob.y + ob.height / 2 + 40, { steps: 8 }); await page.mouse.up();
const p1 = await pos();
assert.ok(p1[0] > p0[0] + 5 && p1[1] > p0[1] - 1, `the object moved (${p0} -> ${p1})`);
assert.equal(await steps(), hs0 + 1, 'one drag = one undo step');
await page.keyboard.press('Control+z');
const p2 = await pos();
assert.ok(Math.abs(p2[0] - p0[0]) < 0.2 && Math.abs(p2[1] - p0[1]) < 0.2, `undo puts it back (${p2} vs ${p0})`);
const op = page.locator('[data-pt="opacity"]');
if (await op.count()) {
  await op.fill('50%'); await op.press('Enter');
  assert.equal(await page.evaluate(() => window.__test.P.opacity), 0.5, 'typed 50% sets opacity 0.5');
  await page.locator('[data-p="opacity"]').first().dblclick();
  assert.equal(await page.evaluate(() => window.__test.P.opacity), 1, 'double-click resets opacity');
}
// 5. the File menu closes with Esc; deleting with nothing selected leaves no history step
await page.click('.mb');
assert.equal(await page.$$eval('.menu.open', (m) => m.length), 1, 'menu bar menu opens');
await page.keyboard.press('Escape');
assert.equal(await page.$$eval('.menu.open', (m) => m.length), 0, 'Esc closes the menu bar menu');
await page.evaluate(() => window.__test.run('scene.object.select', { index: -1 }));
const s0 = await steps();
await page.evaluate(() => window.__test.run('scene.object.delete', {}));
await page.keyboard.press('Delete');
assert.equal(await steps(), s0, 'nothing selected: no history step');
assert.match(await page.$eval('#toolbar', (e) => e.textContent), /追加.*削除.*横に分割/s, 'toolbar labels carry Japanese');
assert.deepEqual(errors, [], 'no page errors');
await browser.close();
console.log('ui-test drag: ok (dividers, log height, menus, object move + undo, property typing)');
