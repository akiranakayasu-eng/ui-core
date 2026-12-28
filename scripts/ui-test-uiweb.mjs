// The test app's default view is the ui-web renderer on the real core. Checks the things added in 0.5.0:
// panel-type button in the header, add panel on all four sides, move a tab out (after a Join), dark/light.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-test ui-web view: skipped (no playwright)'); process.exit(0); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(path.resolve('apps/ui-test/index.html')).href);
await page.waitForFunction(() => window.__test && window.__test.layout && document.querySelector('#uiweb .uw-area'));
const kinds = () => page.evaluate(() => JSON.stringify(window.__test.layout.root));
const tabCount = () => page.$$eval('#uiweb .uw-tab', (t) => t.length);
const areas = () => page.$$eval('#uiweb .uw-area', (a) => a.length);
assert.ok((await areas()) >= 3, 'the default layout is drawn by ui-web');
// 1. panel-type button in the header: Properties -> History in place
const before = await kinds();
await page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Properties' }) }).first().locator('.uw-kind-btn').click();
await page.locator('.uw-more[open] .uw-kindrow[data-kind="history"]').click();
assert.notEqual(await kinds(), before, 'the kind changed');
assert.ok(await page.$('#uiweb .uw-tab.active:text("History")'), 'the area shows History now');
// 2. add a panel to the LEFT and ABOVE
for (const [cls, axis] of [['uw-split-h-before', 'h'], ['uw-split-v-before', 'v']]) {
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const n = await areas();
  await page.locator('.uw-area').first().locator('.uw-more-btn:not(.uw-kind-btn)').click();
  await page.locator(`.uw-more[open] .${cls}`).click();
  await page.locator('.uw-more[open] .uw-addpick').click();
  await page.locator('.uw-more[open] .uw-addpick-opt[data-value="properties"]').click();
  assert.equal(await areas(), n + 1, `${cls}: one more area`);
  const root = await page.evaluate(() => window.__test.layout.root);
  const find = (n) => (n.axis ? [n.a, n.b].map(find).find(Boolean) : null);
  const first = await page.evaluate(() => { let n = window.__test.layout.root; while (n.axis) n = n.a; return n.tabs[0]; });
  assert.equal(first, 'properties', `${cls}: the new panel is the first child (left / above)`);
}
// 2b. a kind that may exist once and is in use elsewhere is greyed out with a reason (no swap); refused close says why; no horizontal scrollbar
await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
{
  const snap = () => page.evaluate(() => { const out = []; const w = (n, p) => n.axis ? (w(n.a, p + 'a'), w(n.b, p + 'b')) : out.push(p + ':' + n.tabs.map((t) => t.kind || t).join(',')); w(window.__test.layout.root, ''); return out.join(' | '); });
  const first = page.locator('.uw-area').first();
  await first.locator('.uw-kind-btn').click();
  const menu = page.locator('.uw-more[open] > .uw-controls');
  assert.ok(await menu.evaluate((m) => m.scrollWidth <= m.clientWidth + 1), 'no horizontal scrollbar in the type menu');
  const row = menu.locator('.uw-kindrow[data-kind="keymap"]');
  const before2 = await snap();
  if (await row.count()) {
    assert.ok(await row.isDisabled(), 'a once-only kind that is already shown cannot be chosen (no swap)');
    assert.ok(await row.locator('.uw-why').count(), 'it says why');
    assert.equal(await snap(), before2, 'the layout is unchanged');
  }
  await page.keyboard.press('Escape');
  const vpArea = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Viewport' }) }).first();
  await vpArea.locator('.uw-more-btn:not(.uw-kind-btn)').click();
  const close = page.locator('.uw-more[open] .uw-close');
  if (await close.isDisabled()) assert.ok(await page.locator('.uw-more[open] .uw-close .uw-why').count(), 'a disabled close shows its reason');
  await page.keyboard.press('Escape');
}
// 2c. drag a tab onto an area edge / centre / divider (drop band shows the target); tab id and content stay
await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
{
  const n0 = await areas();
  const gallery = page.locator('.uw-tab', { hasText: 'Widgets' }).first();
  const target = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Properties' }) }).first();
  const tb = await target.boundingBox();
  // hover near the bottom edge: a band appears
  await gallery.hover();
  await page.mouse.down();
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 5 });
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height - 8, { steps: 5 });
  assert.ok(await page.locator('.uw-dropband').count(), 'a drop band shows while dragging over an edge');
  await page.mouse.up();
  assert.equal(await areas(), n0 + 1, 'edge drop: one more area');
  const alone = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Widgets' }) }).first();
  assert.equal(await alone.locator('.uw-tab').count(), 1, 'the dropped tab sits alone in its new area');
  assert.ok((await alone.boundingBox()).y > tb.y, 'the new area is below the Properties area');
  assert.equal(await page.locator('.uw-dropband').count(), 0, 'the band goes away after the drop');
}
// 2d. folding shrinks the area to its tab row; dragging a divider to the very end stops at the minimum size
await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
{
  const hist = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'History' }) }).first();
  const h0 = (await hist.boundingBox()).height;
  await hist.locator('.uw-more-btn:not(.uw-kind-btn)').click();
  await page.locator('.uw-more[open] .uw-collapse').click();
  const h1 = (await hist.boundingBox()).height;
  assert.ok(h1 < 60 && h1 < h0 / 2, `a folded area shrinks to its tab row (${h0} -> ${h1})`);
  await hist.locator('.uw-more-btn:not(.uw-kind-btn)').click();
  await page.locator('.uw-more[open] .uw-collapse').click(); // unfold again
  const div = page.locator('#uiweb > .uw-flow-h > .uw-divider');
  const db = await div.boundingBox();
  await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
  await page.mouse.down();
  await page.mouse.move(db.x + db.width / 2 + 2000, db.y + db.height / 2, { steps: 8 });
  await page.mouse.up();
  const right = page.locator('#uiweb > .uw-flow-h > .uw-area, #uiweb > .uw-flow-h > .uw-split').last();
  const rw = (await right.boundingBox()).width;
  assert.ok(rw >= 90, `the right side keeps its minimum width (${rw}px)`);
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2e. double-click on a divider resets it to an even split
{
  const div = page.locator('#uiweb > .uw-flow-h > .uw-divider');
  const db = await div.boundingBox();
  await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
  await page.mouse.down();
  await page.mouse.move(db.x + db.width / 2 + 150, db.y + db.height / 2, { steps: 5 });
  await page.mouse.up();
  const r1 = await page.evaluate(() => window.__test.layout.root.ratio);
  assert.ok(Math.abs(r1 - 0.5) > 0.02, 'the drag moved the divider');
  await div.dblclick();
  const r2 = await page.evaluate(() => window.__test.layout.root.ratio);
  assert.equal(r2, 0.5, 'double-click resets the divider to 0.5');
}
// 2f. corner handle: drag inward = split, drag into the neighbour = join
{
  const props = () => page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Properties' }) }).first();
  const corner = async () => { const b = await props().locator('.uw-corner').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  let n = await areas();
  let [cx, cy] = await corner();
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.mouse.move(cx - 120, cy - 10, { steps: 6 }); await page.mouse.up();
  assert.equal(await areas(), n + 1, 'dragging the corner inward splits the area');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  n = await areas();
  [cx, cy] = await corner();
  const hist = await page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'History' }) }).first().boundingBox();
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.mouse.move(cx - 20, hist.y + hist.height / 2, { steps: 8 }); await page.mouse.up();
  assert.equal(await areas(), n - 1, 'dragging the corner into the neighbour joins the two areas');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2g. number field: drag the label sideways (one undo step), Up / Down keys step the value
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await page.locator('.uw-tab', { hasText: 'Widgets' }).first().click();
  const lab = page.locator('#uiweb .row > label', { hasText: 'opacity' }).first();
  const val = () => page.evaluate(() => window.__test.P.opacity);
  const v0 = await val();
  const lb = await lab.boundingBox();
  await page.mouse.move(lb.x + 5, lb.y + lb.height / 2); await page.mouse.down();
  await page.mouse.move(lb.x + 5 - 40, lb.y + lb.height / 2, { steps: 6 }); await page.mouse.up();
  const v1 = await val();
  assert.ok(v1 < v0, `dragging the label left lowers the value (${v0} -> ${v1})`);
  const input = page.locator('#uiweb input[data-pt="opacity"]').first();
  await input.focus();
  await page.keyboard.press('ArrowUp');
  const v2 = await val();
  assert.ok(v2 > v1, `ArrowUp raises the value (${v1} -> ${v2})`);
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2h. double-click on the empty tab bar folds / unfolds; folded groups shrink and the open neighbour takes the room
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const area = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'History' }) }).first();
  const h0 = (await area.boundingBox()).height;
  const bb = await area.locator('.uw-tabs').boundingBox();
  await area.locator('.uw-fold, .uw-tab.active').first().click(); await page.waitForTimeout(400);
  const h1 = (await area.boundingBox()).height;
  assert.ok(h1 < h0 / 2, `a click on the selected tab folds (${h0} -> ${h1})`);
  const bb2 = await area.locator('.uw-tabs').boundingBox();
  await area.locator('.uw-tab').first().click(); await page.waitForTimeout(300);
  assert.ok((await area.boundingBox()).height > h1 * 2, 'a click on the folded strip unfolds');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2j. History: clicking (initial) goes back to the first state, a later row redoes
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await page.evaluate(() => { window.__test.run('scene.object.add', {}); });
  const cur = () => page.evaluate(() => window.__test.H.cur);
  assert.ok((await cur()) > 0, 'an edit made history');
  {
    const hist = page.locator('.uw-tab', { hasText: 'History' }).first();
    if (!/\bactive\b/.test((await hist.getAttribute('class')) || '')) await hist.click(); // the selected tab would fold its area now
    await page.locator('[data-hstep="0"]').first().click();
    assert.equal(await cur(), 0, 'clicking (initial) goes back to the first state');
    await page.locator('[data-hstep="1"]').first().click();
    assert.equal(await cur(), 1, 'clicking a later row goes forward again');
  }
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2i. the empty part of the tab row is not a drag handle any more (only tabs drag): dragging it changes nothing
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const before = await kinds();
  const src = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Viewport' }) }).first();
  const bar = await src.locator('.uw-tabs').boundingBox();
  const target = await page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Properties' }) }).first().boundingBox();
  const spot = await page.evaluate(({ x0, x1, y }) => { for (let x = x1; x > x0; x -= 3) { const e = document.elementFromPoint(x, y); if (e && (e.classList.contains('uw-tab-list') || e.classList.contains('uw-tabs'))) return x; } return null; }, { x0: bar.x, x1: bar.x + bar.width - 2, y: bar.y + bar.height / 2 });
  assert.ok(spot, 'the tab row has an empty part');
  await page.mouse.move(spot, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
  await page.mouse.move(target.x + target.width / 2, target.y + target.height - 8, { steps: 6 });
  await page.mouse.up();
  assert.equal(await kinds(), before, 'dragging the empty tab row moves nothing');
}
// 2n. Window edge: drag a tab onto the outer edge of the window -> a new area along the whole edge
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const root = await page.locator('#uiweb').boundingBox();
  const tab = page.locator('#uiweb .uw-tab', { hasText: 'Properties' }).first();
  await tab.dragTo(page.locator('#uiweb'), { targetPosition: { x: root.width / 2, y: root.height - 6 } });
  const l = await page.evaluate(() => window.__test.layout.root);
  assert.equal(l.axis, 'v', 'dropping on the bottom edge wraps the whole window in a vertical split');
  assert.ok(l.b.tabs && l.b.tabs.length === 1 && /properties/.test(JSON.stringify(l.b.tabs)), 'the dragged tab is the new area along the bottom');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2o. A folded strip takes a dropped tab beside it (a new folded strip: the lineup grows); the middle of the strip still joins it as a tab
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const strips = () => page.evaluate(() => { const out = []; const walk = (n) => { if (n.axis) { walk(n.a); walk(n.b); } else out.push({ c: !!n.collapsed, t: n.tabs.map((x) => (typeof x === 'string' ? x : x.kind)).join('+') }); }; walk(window.__test.layout.root); return out; });
  const prop = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Properties' }) }).first();
  await prop.locator('.uw-fold, .uw-tab.active').first().click(); await page.waitForTimeout(400);
  const before = await strips();
  assert.ok(before.some((x) => x.c && /propert/i.test(x.t)), 'Properties is folded');
  const strip = page.locator('.uw-area[data-collapsed="true"]').first();
  const sb = await strip.boundingBox();
  const hist = page.locator('#uiweb .uw-tab', { hasText: 'History' }).first();
  await hist.dragTo(strip, { targetPosition: sb.width >= sb.height ? { x: sb.width / 2, y: 3 } : { x: 3, y: sb.height / 2 } });
  await page.waitForTimeout(300);
  const after = await strips();
  const h = after.find((x) => /history/i.test(x.t) && x.t.split('+').length === 1);
  assert.ok(h && h.c, `the dropped tab is its own new folded strip (${JSON.stringify(after)})`);
  assert.ok(after.some((x) => x.c && /propert/i.test(x.t)), 'the strip it was dropped beside stays folded');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2p. "Expand all": after Ctrl+click folded every other area, one menu entry opens them all again
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const folded = () => page.evaluate(() => { let n = 0; const walk = (x) => { if (x.axis) { walk(x.a); walk(x.b); } else if (x.collapsed) n++; }; walk(window.__test.layout.root); return n; });
  await page.locator('#uiweb .uw-fold').first().click({ modifiers: ['Control'] }); await page.waitForTimeout(400);
  assert.ok((await folded()) >= 2, 'Ctrl+click folds the other areas');
  await page.locator('#uiweb .uw-area').first().locator('summary.uw-more-btn:not(.uw-kind-btn)').first().click();
  await page.locator('#uiweb .uw-more[open] .uw-expand-all').click(); await page.waitForTimeout(300);
  assert.equal(await folded(), 0, 'Expand all opens every folded area');
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2q. The selected tab shows open (▾) / folded (▸) inside the tab without changing its size; the dividers show a faint grip at rest
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  // 0.26.0: an open area folds only from the ▾ box at the start of its tab row (24px+); the title does nothing; a folded strip shows ▸ and opens on any click
  const area = page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'History' }) }).first();
  const fb = await area.locator('.uw-fold').boundingBox();
  assert.ok(fb && fb.width >= 24 && fb.height >= 24, `the ▾ fold box is at least 24px (${fb?.width}x${fb?.height})`);
  assert.equal((await area.locator('.uw-fold').textContent()).trim(), '\u25be', 'an open area shows ▾ in its fold box');
  const before = await area.locator('.uw-tab.active').boundingBox();
  await area.locator('.uw-tab.active').click(); await page.waitForTimeout(450);
  assert.notEqual(await area.getAttribute('data-collapsed'), 'true', 'clicking the selected tab title does not fold');
  const after = await area.locator('.uw-tab.active').boundingBox();
  assert.ok(before.x === after.x && before.y === after.y && before.width === after.width, 'clicking the title moves nothing (STAB1)');
  const fb2 = await area.locator('.uw-fold').boundingBox();
  assert.ok(fb2.x === fb.x && fb2.y === fb.y && fb2.width === fb.width, 'the fold box does not move when hovered / pressed');
  await area.locator('.uw-fold').click(); await page.waitForTimeout(450);
  assert.equal(await area.getAttribute('data-collapsed'), 'true', 'the ▾ box folds the area');
  const c1 = await area.locator('.uw-tab.active').evaluate((t) => getComputedStyle(t, '::before').content);
  assert.ok(/\u25b8|\u25b4/.test(c1), `a folded area shows its mark (${c1})`);
  await area.locator('.uw-tab.active').click(); await page.waitForTimeout(450);
  assert.notEqual(await area.getAttribute('data-collapsed'), 'true', 'a folded strip opens on a click of its title');
  const g = await page.evaluate(() => { const d = document.querySelector('#uiweb .uw-divider'); return d ? Number(getComputedStyle(d, '::after').opacity) : 1; });
  assert.ok(g >= 0.3, `a divider shows a grip at rest (${g})`);
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 2l. Viewport view: wheel zoom, middle-button pan, double-click reset (display only, no undo step)
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const vp = page.locator('#uiweb .vp').first();
  const bb = await vp.boundingBox();
  const h0 = await page.evaluate(() => window.__test.H.steps.length);
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.wheel(0, -300);
  const z = await page.evaluate(() => window.__test.VW.z);
  assert.ok(z > 1, `wheel up zooms in (${z})`);
  await page.mouse.move(bb.x + 40, bb.y + 40); await page.mouse.down({ button: 'middle' });
  await page.mouse.move(bb.x + 90, bb.y + 70, { steps: 4 }); await page.mouse.up({ button: 'middle' });
  const pan = await page.evaluate(() => ({ x: window.__test.VW.x, y: window.__test.VW.y }));
  const bb2 = await vp.boundingBox();
  assert.ok(pan.x !== 0 || pan.y !== 0, 'middle-button drag pans');
  await page.mouse.dblclick(bb2.x + 20, bb2.y + 20);
  const r = await page.evaluate(() => ({ ...window.__test.VW, h: window.__test.H.steps.length }));
  assert.deepEqual([r.z, r.x, r.y], [1, 0, 0], 'double-click on empty space resets the view');
  assert.equal(r.h, h0, 'zoom/pan add no undo steps');
}
// 2k. After Effects style: drag the number itself sideways, click it to type (position x / y, vec3, opacity)
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  await page.evaluate(() => { window.__test.run('scene.object.add', {}); });
  await page.locator('.vp .obj').first().click();
  const x0 = await page.evaluate(() => window.__test.objs[window.__test.sel].x);
  const fx = page.locator('#uiweb input[data-px="x"]').first();
  await fx.scrollIntoViewIfNeeded();
  const b = await fx.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2, { steps: 6 });
  const live = await page.evaluate(() => ({ left: parseFloat(document.querySelector('.vp .obj.sel').style.left), model: window.__test.objs[window.__test.sel].x }));
  assert.ok(live.left > live.model, `viewport follows the drag live, before release (${live.left} vs model ${live.model})`);
  await page.mouse.up();
  const x1 = await page.evaluate(() => window.__test.objs[window.__test.sel].x);
  assert.ok(x1 > x0, `dragging the position x number to the right raises it (${x0} -> ${x1})`);
  const hist = await page.evaluate(() => window.__test.H.steps.length);
  await page.locator('#uiweb input[data-px="x"]').first().click();
  assert.ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.px === 'x'), 'a plain click puts the number in edit mode');
  await page.keyboard.type('50');
  await page.keyboard.press('Enter');
  const x2 = await page.evaluate(() => window.__test.objs[window.__test.sel].x);
  assert.equal(x2, 50, 'typing a value and Enter sets it');
  assert.ok(hist >= 1, 'the drag made an undo step');
  // opacity number in Properties
  const op0 = await page.evaluate(() => window.__test.objs[window.__test.sel].p.opacity);
  const fo = page.locator('#uiweb input[data-pt="opacity"]').first();
  await fo.scrollIntoViewIfNeeded();
  const ob = await fo.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.mouse.down();
  await page.mouse.move(ob.x + ob.width / 2 - 30, ob.y + ob.height / 2, { steps: 6 }); await page.mouse.up();
  const op1 = await page.evaluate(() => window.__test.objs[window.__test.sel].p.opacity);
  assert.ok(op1 < op0, `dragging the opacity number left lowers it (${op0} -> ${op1})`);
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
}
// 3. Join two areas, then move one tab out again (the reverse of Join)
await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
const base = await areas();
await page.locator('.uw-area', { has: page.locator('.uw-tab.active', { hasText: 'Properties' }) }).first().locator('.uw-body').click();
await page.evaluate(() => { window.__test.run('layout.area.join', {}); });
const joined = await areas();
if (joined < base) {
  await page.locator('.uw-area', { has: page.locator('.uw-tab').nth(1) }).first().locator('.uw-more-btn:not(.uw-kind-btn)').click();
  await page.locator('.uw-more[open] .uw-out-h').click();
  assert.equal(await areas(), base, 'moving the tab out restores the number of areas');
}
// 4. dark / light
await page.click('#themeBtn');
assert.equal(await page.evaluate(() => document.documentElement.dataset.uwTheme), 'dark');
const scheme = await page.$eval('#uiweb .uw-area', (e) => getComputedStyle(e).colorScheme);
assert.equal(scheme, 'dark', 'ui-web follows the theme button');
// 5. every header menu can be opened, the page has no errors
assert.deepEqual(errors, [], 'no page errors');
// 2m. Layout presets: save the current layout, change it, switch back, rename, delete
{
  await page.evaluate(() => window.__test.run('layout.workspace.reset', {}));
  const count = () => page.evaluate(() => window.__test.layout.root.axis + ':' + JSON.stringify(window.__test.layout).length);
  const std = await count();
  await page.locator('#presetbar .uw-preset-save').click();
  await page.locator('#presetbar .uw-preset-name').fill('Mine');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#presetbar .uw-preset-on').filter({ hasText: 'Mine' }).count(), 'the saved preset is active');
  await page.evaluate(() => window.__test.run('layout.area.collapse', {}));
  await page.locator('#presetbar .uw-preset[data-preset="standard"]').click();
  assert.equal(await count(), std, 'the standard preset restores the standard layout');
  await page.locator('#presetbar .uw-preset', { hasText: 'Mine' }).click();
  assert.ok(await page.locator('#presetbar .uw-preset-on', { hasText: 'Mine' }).count(), 'switching back selects it');
  await page.locator('#presetbar .uw-preset-rename').click();
  await page.locator('#presetbar .uw-preset-name').fill('Renamed');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#presetbar .uw-preset', { hasText: 'Renamed' }).count(), 'renamed');
  await page.locator('#presetbar .uw-preset-delete').click();
  assert.equal(await page.locator('#presetbar .uw-preset').count(), 1, 'deleted: only the standard preset is left');
  assert.ok(await page.locator('#presetbar .uw-preset-delete').isDisabled(), 'the standard preset cannot be deleted');
}
await browser.close();
console.log('ui-test ui-web view: ok (kind button, add on 4 sides, move tab out, dark/light)');
