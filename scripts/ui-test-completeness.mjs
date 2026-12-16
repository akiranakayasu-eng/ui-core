// Completeness checks on the real test app (ui-web + real core wasm): maximize, narrow windows, auto-restore,
// command palette, reduced motion, divider Ctrl snap / Shift link. Set SHOTS=<dir> to save screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-test completeness: skipped (no playwright)'); process.exit(0); } }
const shots = process.env.SHOTS;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const url = pathToFileURL(path.resolve('apps/ui-test/index.html')).href;
async function open(width = 1440, height = 900, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...opts });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__test && window.__test.layout && document.querySelector('#uiweb .uw-area'));
  return { page, ctx, errors };
}
const shot = async (page, name, full = false) => { if (shots) await page.screenshot({ path: path.join(shots, name), fullPage: full }); };
const sizes = (page) => page.$$eval('#uiweb .uw-area', (a) => a.filter((x) => x.offsetParent !== null).map((x) => [Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)]));

// 1. maximize: Ctrl+Space (and the menu item) really changes what is drawn; again restores
{
  const { page, ctx, errors } = await open();
  const before = await sizes(page);
  assert.ok(before.length >= 3);
  await page.mouse.click(300, 300); // make an area active
  await page.keyboard.press('Control+Space');
  const max = await sizes(page);
  assert.equal(max.length, 1, 'maximized: only one area is visible');
  const root = await page.locator('#uiweb').boundingBox();
  assert.ok(max[0][0] >= root.width - 4 && max[0][1] >= root.height - 4, `the maximized area fills the window (${max[0]} vs ${root.width}x${root.height})`);
  await shot(page, 'max-after.png');
  await page.keyboard.press('Control+Space');
  assert.equal((await sizes(page)).length, before.length, 'Ctrl+Space again restores every area');
  // via the area's ⋯ menu
  const dots = (n) => page.locator('#uiweb .uw-area').nth(n).locator('summary.uw-more-btn:not(.uw-kind-btn)');
  await dots(0).click();
  await page.locator('#uiweb .uw-area').nth(0).locator('.uw-maximize').click();
  assert.equal((await sizes(page)).length, 1, 'the menu item maximizes');
  await page.locator('#uiweb .uw-area').nth(0).locator('summary.uw-more-btn:not(.uw-kind-btn)').click();
  await page.locator('#uiweb .uw-area').nth(0).locator('.uw-maximize').click();
  assert.equal((await sizes(page)).length, before.length, 'the menu item restores');
  assert.deepEqual(errors, []); await ctx.close();
}
// 2. narrow windows: areas stack and stay readable (320 / 480 / 600), page does not scroll sideways
for (const w of [320, 480, 600]) {
  const { page, ctx } = await open(w, 800);
  const s = await sizes(page);
  assert.ok(s.every(([aw, ah]) => aw >= w - 24 && ah >= 150), `${w}px: every area is wide and tall enough to read (${JSON.stringify(s)})`);
  // nothing inside an area sticks out to the right of the area (sliders, fields) — also on the Widgets tab
  await page.locator('#uiweb .uw-tab', { hasText: 'Widgets' }).first().click();
  const out = await page.evaluate(() => { const bad = []; for (const a of document.querySelectorAll('#uiweb .uw-area')) { const ar = a.getBoundingClientRect(); const rr = document.querySelector('#uiweb').getBoundingClientRect(); if (ar.right > rr.right + 1) bad.push('area ' + Math.round(ar.right - rr.right)); for (const e of a.querySelectorAll('.uw-body *')) { const r = e.getBoundingClientRect(); if (r.width && r.right > ar.right + 1) bad.push(e.tagName + '.' + e.className + ' +' + Math.round(r.right - ar.right)); } } return bad.slice(0, 6); });
  assert.deepEqual(out, [], `${w}px: nothing sticks out to the right`);
  const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflowX, false, `${w}px: no sideways page scroll`);
  if (w === 320) await shot(page, 'narrow-320.png', true);
  await ctx.close();
}
{ // wide again: not stacked
  const { page, ctx } = await open(1000, 800);
  assert.equal(await page.evaluate(() => document.querySelector('#uiweb').classList.contains('uw-narrow')), false);
  await ctx.close();
}
// 3. auto-restore: a split survives a reload; Reset layout goes back to the standard
{
  const { page, ctx } = await open();
  const n0 = (await sizes(page)).length;
  await page.evaluate(() => window.__test.run('layout.area.split', { axis: 'v' }));
  const n1 = (await sizes(page)).length;
  assert.equal(n1, n0 + 1, 'split made a new area');
  await page.reload();
  await page.waitForFunction(() => window.__test && window.__test.layout && document.querySelector('#uiweb .uw-area'));
  assert.equal((await sizes(page)).length, n1, 'after a reload the layout is restored');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await page.reload();
  await page.waitForFunction(() => window.__test && window.__test.layout && document.querySelector('#uiweb .uw-area'));
  assert.equal((await sizes(page)).length, n0, 'after Reset layout and a reload the standard layout is back');
  await ctx.close();
}
// 4. command palette: four shortcuts open it; filter, arrows, Enter runs, Esc closes
{
  const { page, ctx } = await open();
  for (const k of ['Control+Shift+P', 'Control+K', 'F3', 'Control+P']) {
    await page.keyboard.press(k);
    assert.equal(await page.locator('.uw-palette').count(), 1, `${k} opens the palette`);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.uw-palette').count(), 0, 'Esc closes it');
  }
  await page.keyboard.press('Control+Shift+P');
  await page.keyboard.type('maxim');
  const items = await page.locator('.uw-palette-item').allTextContents();
  assert.ok(items.length >= 1 && /axim/i.test(items[0]), `filtering finds Maximize (${items.join('|')})`);
  await shot(page, 'palette.png');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.uw-palette').count(), 0, 'Enter runs the command and closes');
  assert.equal((await sizes(page)).length, 1, 'the command maximized the area');
  await ctx.close();
}
// 5. reduced motion: no transitions at all inside ui-web
{
  const { page, ctx } = await open(1440, 900, { reducedMotion: 'reduce' });
  const bad = await page.$$eval('#uiweb *', (all) => all.filter((e) => { const z = (t) => !t || /^0s(, 0s)*$/.test(t); return !z(getComputedStyle(e).transitionDuration) || !z(getComputedStyle(e, '::after').transitionDuration) || !z(getComputedStyle(e, '::before').transitionDuration); }).length);
  assert.equal(bad, 0, 'prefers-reduced-motion: no element has a transition');
  const { page: p2, ctx: c2 } = await open(1440, 900, { reducedMotion: 'no-preference' });
  const some = await p2.$$eval('#uiweb *', (all) => all.some((e) => !/^0s(, 0s)*$/.test(getComputedStyle(e, '::after').transitionDuration)));
  assert.equal(some, true, 'without the setting the transitions are still there');
  await ctx.close(); await c2.close();
}
// 6. divider drag: Ctrl snaps to round splits, Shift moves the aligned divider too
{
  const { page, ctx } = await open();
  const root = await page.locator('#uiweb').boundingBox();
  const bar = page.locator('#uiweb .uw-divider.h').first();
  const b = await bar.boundingBox();
  const ratioOf = () => page.evaluate(() => window.__test.layout.root.ratio);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.keyboard.down('Control');
  await page.mouse.move(root.x + root.width * 0.34 + 4, b.y + b.height / 2, { steps: 5 });
  await page.keyboard.up('Control'); await page.mouse.up();
  const r = await ratioOf();
  assert.ok(Math.abs(r - 1 / 3) < 0.002, `Ctrl snaps near 0.34 to exactly 1/3 (${r})`);
  // Shift: reproduce with ordinary operations. Steps: reset; split the Viewport area top/bottom (v); then click each half and
  // split it left/right (h): the two new vertical dividers stand at the same x. Drag one with Shift held: both move.
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await page.mouse.click(root.x + 60, root.y + 120); // inside the Viewport area: it becomes the active one
  await page.evaluate(() => window.__test.run('layout.area.split', { axis: 'v' }));
  const halfBoxes = [];
  for (const n of [0, 1]) halfBoxes.push(await page.locator('#uiweb .uw-area').nth(n).boundingBox()); // before any further split
  for (const hb of halfBoxes) {
    await page.mouse.click(hb.x + 40, hb.y + hb.height / 2);
    await page.evaluate(() => window.__test.run('layout.area.split', { axis: 'h' }));
  }
  const bars = page.locator('#uiweb .uw-divider.h');
  const barsN = await bars.count();
  assert.ok(barsN >= 3, `the steps made two aligned dividers besides the root one (${barsN})`);
  const b2 = await bars.nth(1).boundingBox();
  const xs = await bars.evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().left)));
  assert.ok(xs.filter((x) => Math.abs(x - Math.round(b2.x)) <= 3).length >= 2, `two dividers line up (${xs})`);
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2); await page.mouse.down();
  await page.keyboard.down('Shift');
  await page.mouse.move(root.x + root.width * 0.7, b2.y + b2.height / 2, { steps: 5 });
  await page.keyboard.up('Shift'); await page.mouse.up();
  const xs2 = await bars.evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().left)));
  const moved = xs2.filter((x, i) => Math.abs(x - xs[i]) > 20).length;
  assert.ok(moved >= 2, `Shift: both aligned dividers moved together (before ${xs}, after ${xs2})`);
  // and without Shift only the dragged one moves
  const b3 = await bars.nth(1).boundingBox();
  await page.mouse.move(b3.x + b3.width / 2, b3.y + b3.height / 2); await page.mouse.down();
  await page.mouse.move(b3.x + b3.width / 2 - 60, b3.y + b3.height / 2, { steps: 5 }); await page.mouse.up();
  const xs3 = await bars.evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().left)));
  assert.equal(xs3.filter((x, i) => Math.abs(x - xs2[i]) > 20).length, 1, `without Shift only one divider moves (${xs2} -> ${xs3})`);
  await shot(page, 'divider-shift.png');
  await ctx.close();
}
// 7. two Viewports show the same objects: dragging a square or a number moves it in BOTH while the pointer is still down
{
  const { page, ctx } = await open();
  await page.evaluate(() => window.__test.run('scene.object.add', {}));
  await page.mouse.click(60, 120);
  await page.evaluate(() => window.__test.run('layout.area.split', { axis: 'v', kind: 'viewport' }));
  const vps = page.locator('#uiweb .vp');
  assert.equal(await vps.count(), 2, 'splitting the Viewport area gives a second Viewport');
  const leftOf = (n) => page.evaluate((i) => parseFloat(document.querySelectorAll('#uiweb .vp .obj.sel')[i].style.left), n);
  // (a) number field scrub
  const fx = page.locator('#uiweb input[data-px="x"]').first(); await fx.scrollIntoViewIfNeeded();
  const b = await fx.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2, { steps: 6 });
  const l0 = await leftOf(0), l1 = await leftOf(1);
  assert.ok(Math.abs(l0 - l1) < 0.01, `scrub: both Viewports show the same live position (${l0} vs ${l1})`);
  await page.mouse.up();
  // (b) dragging the square itself
  const sq = page.locator('#uiweb .vp').nth(0).locator('.obj.sel');
  const sb = await sq.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 + 50, sb.y + sb.height / 2 + 10, { steps: 6 });
  const m0 = await leftOf(0), m1 = await leftOf(1);
  assert.ok(Math.abs(m0 - m1) < 0.01 && m0 > l0, `square drag: the other Viewport follows live (${m0} vs ${m1})`);
  await page.mouse.up();
  await ctx.close();
}
// 8. tab menu: right click, menu key, close / close others / change type; middle click closes; double click maximizes
{
  const { page, ctx, errors } = await open();
  const tabsOf = () => page.locator('#uiweb .uw-area').first().locator('.uw-tab').allTextContents();
  const tab = (name) => page.locator('#uiweb .uw-tab', { hasText: name }).first();
  assert.deepEqual(await tabsOf(), ['Viewport', 'Widgets']);
  await tab('Widgets').click({ button: 'right' });
  assert.equal(await page.locator('.uw-tabmenu').count(), 1, 'right click opens the tab menu');
  await shot(page, 'tab-menu.png');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.uw-tabmenu').count(), 0, 'Esc closes it');
  // Viewport is required (the only one): its Close item is greyed with a reason
  await tab('Viewport').click({ button: 'right' });
  assert.ok(await page.locator('.uw-tm-close').isDisabled(), 'closing the only Viewport is refused (greyed)');
  assert.ok(await page.locator('.uw-tm-close .uw-why').count(), '…and says why');
  await page.mouse.click(5, 5);
  assert.equal(await page.locator('.uw-tabmenu').count(), 0, 'a click outside closes it');
  // change type: Widgets -> History
  await tab('Widgets').click({ button: 'right' });
  await page.locator('.uw-tm-kind', { hasText: 'History' }).click();
  assert.deepEqual(await tabsOf(), ['Viewport', 'History'], 'the menu changed the tab type');
  // close tab
  await tab('History').click({ button: 'right' });
  await page.locator('.uw-tm-close').click();
  assert.deepEqual(await tabsOf(), ['Viewport'], 'Close tab removed it');
  // close others / right: add tabs back by moving two tabs into this area via core ops
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await tab('Widgets').click({ button: 'middle' });
  assert.deepEqual(await tabsOf(), ['Viewport'], 'middle click closes a tab');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await tab('Widgets').dblclick();
  assert.equal((await sizes(page)).length, 1, 'double click on a tab maximizes its area');
  await tab('Widgets').dblclick();
  assert.ok((await sizes(page)).length > 1, 'double click again restores');
  // keyboard: the menu key on a focused tab
  await tab('Widgets').focus(); await page.keyboard.press('ContextMenu');
  assert.equal(await page.locator('.uw-tabmenu').count(), 1, 'the menu key opens the tab menu');
  await page.keyboard.press('Escape');
  // close others / close to the right on the 4-tab area
  const ids = await page.evaluate(() => window.__test.layout.root.b.b.tabs);
  await tab('History').click({ button: 'right' });
  assert.ok(await page.locator('.uw-tm-others').count() && await page.locator('.uw-tm-right').count(), 'multi-tab areas offer close others / right');
  await page.locator('.uw-tm-others').click();
  assert.equal(await page.locator('#uiweb .uw-tab', { hasText: 'History' }).count(), 1);
  assert.equal((await page.locator('#uiweb .uw-area').filter({ has: page.locator('.uw-tab', { hasText: 'History' }) }).locator('.uw-tab').count()), 1, 'Close other tabs leaves only the chosen tab');
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 9. panel Undo / Redo (separate from the object Undo), duplicate tab, reopen closed tab
{
  const { page, ctx, errors } = await open();
  const nAreas = async () => (await sizes(page)).length;
  const n0 = await nAreas();
  await page.mouse.click(60, 120);
  await page.evaluate(() => window.__test.run('layout.area.split', { axis: 'v', kind: 'viewport' }));
  assert.equal(await nAreas(), n0 + 1);
  await page.keyboard.press('Control+Alt+z');
  assert.equal(await nAreas(), n0, 'Ctrl+Alt+Z undoes the panel change');
  await page.keyboard.press('Control+Alt+Shift+z');
  assert.equal(await nAreas(), n0 + 1, 'Ctrl+Alt+Shift+Z redoes it');
  // the object Undo is untouched by panel changes: Ctrl+Z does not undo the split
  await page.keyboard.press('Control+z');
  assert.equal(await nAreas(), n0 + 1, 'Ctrl+Z (object Undo) leaves panels alone');
  // Edit menu entries
  await page.locator('#menubar button', { hasText: '編集' }).click();
  assert.ok(await page.locator('text=layout.undo').count() + await page.locator('text=Undo panel change').count() >= 1, 'Edit menu offers Undo panel change');
  await page.keyboard.press('Escape'); await page.mouse.click(5, 5);
  await page.evaluate(() => window.__test.run('layout.undo', {}));
  assert.equal(await nAreas(), n0);
  // duplicate + reopen on the first area's tabs
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const tabsOf = () => page.locator('#uiweb .uw-area').first().locator('.uw-tab').allTextContents();
  const tab = (name) => page.locator('#uiweb .uw-area').first().locator('.uw-tab', { hasText: name }).first();
  await tab('Widgets').click({ button: 'right' });
  await page.locator('.uw-tm-dup').click();
  assert.deepEqual(await tabsOf(), ['Viewport', 'Widgets', 'Widgets'], 'Duplicate tab adds a second one');
  await page.locator('#uiweb .uw-area').first().locator('.uw-tab', { hasText: 'Widgets' }).nth(1).click({ button: 'right' });
  assert.ok(await page.locator('.uw-tm-reopen').isDisabled(), 'Reopen is greyed while nothing was closed');
  await page.keyboard.press('Escape');
  await page.locator('#uiweb .uw-area').first().locator('.uw-tab', { hasText: 'Widgets' }).nth(1).click({ button: 'middle' });
  assert.deepEqual(await tabsOf(), ['Viewport', 'Widgets']);
  await tab('Widgets').click({ button: 'right' });
  await page.locator('.uw-tm-reopen').click();
  assert.deepEqual(await tabsOf(), ['Viewport', 'Widgets', 'Widgets'], 'Reopen closed tab brings it back into the same area');
  // Undo panel change reverts the reopen
  await page.keyboard.press('Control+Alt+z');
  assert.deepEqual(await tabsOf(), ['Viewport', 'Widgets']);
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 10. panel actions: buttons at the right of the tab row, greyed with a reason, toggles, moved into the ⋯ menu in a narrow area
{
  const { page, ctx, errors } = await open();
  const first = page.locator('#uiweb .uw-area').first();
  assert.ok(await first.locator('.uw-pa-inline .uw-pa').count() >= 4, 'the Viewport tab row has its own buttons');
  const fit = first.locator('.uw-pa-inline .uw-pa-fit');
  assert.ok(await fit.isDisabled(), 'Fit is greyed while the view already fits');
  assert.match(await fit.getAttribute('title'), /すでに全体表示/, '…and the tooltip says why');
  await first.locator('.vp').hover(); await page.mouse.wheel(0, -300);
  assert.ok(await fit.isEnabled(), 'after zooming, Fit is available (the buttons follow the state)');
  await fit.click();
  assert.equal(await page.evaluate(() => window.__test.VW.z), 1, 'Fit resets the zoom');
  // toggle
  const hints = first.locator('.uw-pa-inline .uw-pa-hints');
  assert.equal(await hints.getAttribute('aria-pressed'), 'true');
  await hints.click();
  assert.equal(await first.locator('.uw-pa-inline .uw-pa-hints').getAttribute('aria-pressed'), 'false', 'a toggle button shows its state');
  assert.equal(await page.locator('#uiweb .kbd').first().isVisible(), false, 'and acts');
  // an action that runs an operator
  const n0 = await page.evaluate(() => window.__test.objs.length);
  await first.locator('.uw-pa-inline .uw-pa-add').click();
  assert.equal(await page.evaluate(() => window.__test.objs.length), n0 + 1, 'Add rectangle runs the operator');
  // the empty part of the tab row still folds on double click, the buttons do not
  const emptySpot = async () => first.evaluate((box) => { // a point in the tab row that is not on a tab or a button
    const r = box.querySelector('.uw-tabs').getBoundingClientRect(), y = r.top + r.height / 2;
    for (let x = r.right - 2; x > r.left; x -= 3) { const e = document.elementFromPoint(x, y); if (e && (e.classList.contains('uw-tab-list') || e.classList.contains('uw-tabs'))) return { x, y }; }
    if (box.dataset.fold === 'v') { const cx = r.left + r.width / 2; for (let yy = r.bottom - 2; yy > r.top; yy -= 3) { const e = document.elementFromPoint(cx, yy); if (e && (e.classList.contains('uw-tab-list') || e.classList.contains('uw-tabs'))) return { x: cx, y: yy }; } } // a vertically folded strip: scan downwards
    return null; });
  const sp1 = await emptySpot(); assert.ok(sp1, 'there is an empty spot in the tab row');
  await page.mouse.dblclick(sp1.x, sp1.y);
  assert.equal(await first.getAttribute('data-collapsed'), 'true', 'double click on the empty tab row still folds');
  await page.waitForTimeout(300);
  const sp2 = await emptySpot(); assert.ok(sp2, 'and the folded row still has one');
  await page.mouse.dblclick(sp2.x, sp2.y);
  assert.equal(await first.getAttribute('data-collapsed'), null);
  await shot(page, 'panel-actions.png');
  assert.deepEqual(errors, []); await ctx.close();
}
{ // language: English by default; the CSS hides the other language; tooltips use one language
  const { page, ctx } = await open();
  const state = () => page.evaluate(() => {
    const vis = (sel) => [...document.querySelectorAll(sel)].some((e) => getComputedStyle(e).display !== 'none' && e.offsetParent !== null);
    const t = document.querySelector('#uiweb .uw-area .uw-split-h, #uiweb .uw-area .uw-act')?.title || '';
    return { ja: vis('#uiweb .uw-ja'), en: vis('#uiweb .uw-en'), lang: document.querySelector('#uiweb')?.closest('[data-uw-lang]')?.getAttribute('data-uw-lang') || null, title: t };
  });
  // open an area's more menu so its rows exist
  await page.locator('#uiweb .uw-more-btn').first().click();
  let st = await state();
  assert.equal(st.lang, 'en', 'English by default'); assert.equal(st.ja, false, 'Japanese spans hidden by default'); assert.equal(st.en, true);
  assert.ok(!/ \/ /.test(st.title), 'tooltip is one language: ' + st.title);
  await page.evaluate(() => window.__test.uiw.setLang('ja')); await page.locator('#uiweb .uw-more-btn').first().click();
  st = await state(); assert.equal(st.ja, true); assert.equal(st.en, false, 'Japanese only');
  await page.evaluate(() => window.__test.uiw.setLang('both')); await page.locator('#uiweb .uw-more-btn').first().click();
  st = await state(); assert.ok(st.ja && st.en, 'both languages');
  await ctx.close();
}
{ // text contrast 4.5:1 and a 20px target for every visible button, in both themes (the test app and ui-web)
  const { page, ctx } = await open();
  for (const th of ['light', 'dark']) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; document.documentElement.dataset.uwTheme = t; }, th);
    const r = await page.evaluate(() => {
      const P = (c) => c.match(/[\d.]+/g).slice(0, 4).map(Number);
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = (c) => 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
      const bg = (e) => { for (let n = e; n; n = n.parentElement) { const c = P(getComputedStyle(n).backgroundColor); if (c.length < 4 || c[3] > 0.5) return c; } return [255, 255, 255]; };
      const low = [];
      for (const e of document.querySelectorAll('body *')) {
        if (!e.offsetParent || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const cs = getComputedStyle(e); if (parseFloat(cs.opacity) < 1 || e.disabled) continue;
        const a = L(P(cs.color)), b = L(bg(e)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < 4.5) low.push(`${e.className.slice(0, 24)}|${(e.textContent || '').trim().slice(0, 14)}|${ratio.toFixed(2)}`);
      }
      const small = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && !e.disabled).filter((e) => { const b = e.getBoundingClientRect(); return b.width < 20 || b.height < 20; }).map((e) => e.className.slice(0, 30));
      return { low, small };
    });
    console.log(th, JSON.stringify(r));
    assert.deepEqual(r.low, [], `${th}: text below 4.5:1`);
    assert.deepEqual(r.small, [], `${th}: targets under 20px`);
  }
  await ctx.close();
}
{ // narrow area: only the buttons scroll sideways (wheel, Shift+wheel, Ctrl+wheel); the tab names stay; a faint fade marks the hidden side
  const { page, ctx } = await open(1440, 800);
  const first = page.locator('#uiweb .uw-area').first();
  await first.evaluate((e) => { e.style.flex = '0 0 150px'; e.style.inlineSize = '150px'; e.style.minInlineSize = '0'; }); // a narrow area (the window width is not what matters)
  const inline = first.locator('.uw-pa-inline');
  assert.equal(await inline.isVisible(), true, 'the buttons stay in the tab row');
  await inline.evaluate((e) => new Promise((r) => { const t0 = Date.now(); const w = () => (e.classList.contains('uw-fade-end') || Date.now() - t0 > 2000 ? r() : requestAnimationFrame(w)); w(); })); // the fade follows the next layout
  const m = await inline.evaluate((e) => ({ over: e.scrollWidth > e.clientWidth, fadeEnd: e.classList.contains('uw-fade-end'), fadeStart: e.classList.contains('uw-fade-start') }));
  assert.ok(m.over, 'they do not all fit at this width');
  assert.ok(m.fadeEnd && !m.fadeStart, 'a fade marks the hidden right side');
  const tabsBefore = await first.locator('.uw-tab-list').evaluate((e) => e.scrollLeft);
  const b = await inline.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.wheel(0, 40);
  const x1 = await inline.evaluate((e) => e.scrollLeft);
  assert.ok(x1 > 0, `the wheel over the buttons slides them sideways (${x1})`);
  await page.keyboard.down('Shift'); await page.mouse.wheel(0, 30); await page.keyboard.up('Shift');
  const x2 = await inline.evaluate((e) => e.scrollLeft);
  assert.ok(x2 > x1, `Shift+wheel slides them too (${x1} -> ${x2})`);
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -20); await page.keyboard.up('Control');
  const x3 = await inline.evaluate((e) => e.scrollLeft);
  assert.ok(x3 < x2, `Ctrl+wheel slides them too (${x2} -> ${x3})`);
  assert.ok(await inline.evaluate((e) => e.classList.contains('uw-fade-start')), 'once scrolled, a fade marks the hidden left side');
  assert.equal(await first.locator('.uw-tab-list').evaluate((e) => e.scrollLeft), tabsBefore, 'the tab names did not move');
  await page.mouse.wheel(0, 400);
  const end = await inline.evaluate((e) => ({ x: e.scrollLeft, fadeEnd: e.classList.contains('uw-fade-end'), max: e.scrollWidth - e.clientWidth }));
  assert.ok(Math.abs(end.x - end.max) < 2 && !end.fadeEnd, 'at the far end the right fade goes away');
  await shot(page, 'panel-actions-narrow.png', true);
  await ctx.close();
}
{ // everything fits: the wheel is left alone (the page / panel scrolls as usual)
  const { page, ctx } = await open();
  const inline = page.locator('#uiweb .uw-area').first().locator('.uw-pa-inline');
  assert.equal(await inline.evaluate((e) => e.scrollWidth > e.clientWidth), false);
  await ctx.close();
}
{ // a vertically folded strip opens on a click anywhere on it (not only on the title)
  const { page, ctx, errors } = await open();
  const area = page.locator('#uiweb .uw-area').first();
  await area.locator('.uw-fold').click(); await page.waitForTimeout(300);
  assert.equal(await area.getAttribute('data-fold'), 'v', 'the first area folds to a vertical strip');
  const r = await area.evaluate((a) => { const b = a.getBoundingClientRect(), t = a.querySelector('.uw-tab').getBoundingClientRect(); return { x: b.left + b.width / 2, bottom: b.bottom, top: b.top, tabBottom: t.bottom }; });
  assert.ok(r.bottom - r.tabBottom > 20, 'there is empty strip below the title');
  for (const y of [r.bottom - 6, (r.tabBottom + r.bottom) / 2]) { // far below the title, and just below it
    await page.mouse.click(r.x, y); await page.waitForTimeout(300);
    assert.equal(await area.getAttribute('data-collapsed'), null, `a click on the empty strip (y=${Math.round(y)}) opens the area`);
    await area.locator('.uw-fold').click(); await page.waitForTimeout(300);
    assert.equal(await area.getAttribute('data-fold'), 'v');
  }
  await page.mouse.click(r.x, r.top + 12); await page.waitForTimeout(300); // the fold button itself still toggles (once)
  assert.equal(await area.getAttribute('data-collapsed'), null, 'a click at the top of the strip opens it');
  assert.deepEqual(errors, []); await ctx.close();
}
{ // a horizontally folded row (an area above / below another) is the same strip: data-fold='h', opens on a click anywhere, the title sits at the front
  const { page, ctx, errors } = await open();
  const n = await page.locator('#uiweb .uw-area').count();
  let tested = 0;
  for (let k = 0; k < n; k++) {
    const area = page.locator('#uiweb .uw-area').nth(k);
    await area.locator('.uw-fold').click(); await page.waitForTimeout(300);
    if ((await area.getAttribute('data-fold')) !== 'h') { await area.locator('.uw-fold').click(); await page.waitForTimeout(300); continue; }
    tested++;
    const r = await area.evaluate((a) => { const b = a.getBoundingClientRect(), f = a.querySelector('.uw-fold').getBoundingClientRect(), t = a.querySelector('.uw-tab').getBoundingClientRect(); let ex = null; const yy = b.top + b.height / 2; for (let x = t.right + 6; x < b.right - 2; x += 4) { const e = document.elementFromPoint(x, yy); if (e && (e.classList.contains('uw-tabs') || e.classList.contains('uw-tab-list') || e.classList.contains('uw-area'))) { ex = x; break; } } return { ex, y: yy, right: b.right, gap: t.left - f.right, tabRight: t.right, cursor: getComputedStyle(a).cursor }; });
    assert.ok(r.gap >= 0 && r.gap < 60, `the title sits at the front of the row, after the fold button and the area's own menu button (gap ${r.gap})`);
    assert.equal(r.cursor, 'pointer');
    assert.ok(r.ex, 'the folded row has an empty part'); await page.mouse.click(r.ex, r.y); await page.waitForTimeout(300);
    assert.equal(await area.getAttribute('data-collapsed'), null, 'a click on the empty part of the folded row opens the area');
    await page.mouse.dblclick(r.ex, r.y); await page.waitForTimeout(300); // fold again by double click on the open row's empty part? it is not a strip any more
    if ((await area.getAttribute('data-collapsed')) === 'true') { await area.locator('.uw-fold').click(); await page.waitForTimeout(300); }
  }
  assert.ok(tested >= 1, 'at least one area folds as a row');
  { // the tab row has one height everywhere, and it is narrow (0.20.0)
    const hs = await page.$$eval('.uw-area:not([data-collapsed="true"]) > .uw-tabs', (e) => e.filter((x) => x.offsetParent).map((x) => Math.round(x.getBoundingClientRect().height)));
    assert.ok(hs.length >= 2 && new Set(hs).size === 1 && hs[0] <= 26, `every tab row has the same narrow height (${hs})`);
  }
  assert.deepEqual(errors, []); await ctx.close();
}
await browser.close();
console.log('ui-test completeness: ok (maximize, narrow 320/480/600, auto-restore, palette ×4 keys, reduced motion, Ctrl snap, Shift link, two Viewports live, tab menu, panel Undo, duplicate, reopen, panel actions, sideways wheel scroll, folded strip opens on a click anywhere, row and column alike)');
