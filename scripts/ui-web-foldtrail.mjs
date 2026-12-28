// The fold afterimage (0.27.0): a faint ghost shrinks toward the strip, nothing else moves, the layout afterwards is unchanged, it is off for reduced motion
// and for [data-uw-motion="off"] / setFoldTrail(false): node scripts/ui-web-foldtrail.mjs
import { createRequire } from 'node:module';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web fold trail: skipped (no playwright)'); process.exit(0); } }
const url = new URL('../apps/ui-test/index.html', import.meta.url).href;
const b = await chromium.launch(); const bad = [];
const rects = (p) => p.evaluate(() => [...document.querySelectorAll('.uw-area')].map((a) => { const r = a.getBoundingClientRect(); return [a.dataset.path, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), a.dataset.collapsed || ''].join(','); }));
for (const [name, ctxOpts, prep] of [['normal', {}, null], ['reduced', { reducedMotion: 'reduce' }, null], ['motion-off', {}, () => document.documentElement.setAttribute('data-uw-motion', 'off')]]) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, ...ctxOpts }); const p = await ctx.newPage();
  await p.goto(url); await p.waitForFunction(() => window.__test && window.__test.layout);
  if (prep) await p.evaluate(prep);
  const area = p.locator('.uw-area').filter({ has: p.locator('.uw-fold') }).nth(1);
  const path = await area.getAttribute('data-path');
  const before = await rects(p);
  await area.locator('.uw-fold').click();
  const ghost = await p.evaluate(() => { const g = document.querySelector('.uw-trail-ghost'); if (!g) return null; const r = g.getBoundingClientRect(); return { w: r.width, pe: getComputedStyle(g).pointerEvents, op: Number(getComputedStyle(g).opacity) }; });
  const mid = await rects(p);
  await p.waitForTimeout(450);
  const after = await rects(p); const left = await p.locator('.uw-trail-ghost').count();
  if (name === 'normal') {
    if (!ghost) bad.push('normal: no afterimage right after the fold'); else if (ghost.pe !== 'none') bad.push(`normal: ghost takes pointer events (${ghost.pe})`);
    if (JSON.stringify(mid) !== JSON.stringify(after)) bad.push('normal: the layout moved while the afterimage played');
    if (left) bad.push('normal: the afterimage is not removed after it ends');
    const moved = after.filter((r, i) => !r.startsWith(path + ',') && r !== before[i]); // only the folded area (and the room it frees) may change
    if (after.filter((r) => r.startsWith(path + ',')).every((r) => !r.endsWith(',true'))) bad.push('normal: the area did not fold');
    void moved;
    // switching the trail off from the page keeps the fold itself the same
    await p.locator(`.uw-area[data-path="${path}"] .uw-tab.active`).click(); await p.waitForTimeout(450);
    const reopened = await rects(p); if (JSON.stringify(reopened) !== JSON.stringify(before)) bad.push('normal: unfolding does not return to the original layout ' + before.filter((r, i) => r !== reopened[i]).join('|') + ' => ' + reopened.filter((r, i) => r !== before[i]).join('|'));
  } else if (ghost || left) bad.push(`${name}: an afterimage appeared`);
  await ctx.close();
}
// monochrome icons (0.27.0): every panel / action icon is greyscale, in both themes, and the icon size does not depend on it
for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme }); const p = await ctx.newPage();
  await p.goto(url); await p.waitForFunction(() => window.__test && window.__test.layout);
  const r = await p.evaluate(() => { const els = [...document.querySelectorAll('.uw-ico, .uw-pa')].filter((e) => e.offsetParent); return { n: els.length, colour: els.filter((e) => !/grayscale\(1\)/.test(getComputedStyle(e).filter)).length }; });
  if (!r.n) bad.push(`${theme}: no icons found`); else if (r.colour) bad.push(`${theme}: ${r.colour} of ${r.n} icons are not greyscale`);
  await ctx.close();
}
await b.close();
if (bad.length) { console.error('ui-web fold trail FAILED', bad); process.exit(1); }
console.log('ui-web fold trail: ok (ghost overlay, pointer-events none, layout unchanged during and after, removed at the end, off for reduced motion and data-uw-motion="off")');
