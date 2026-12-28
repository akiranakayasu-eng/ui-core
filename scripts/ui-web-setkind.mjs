// Changing a panel's kind (0.27.2): the header and the contents both become the new kind's, and no area moves: node scripts/ui-web-setkind.mjs
import { createRequire } from 'node:module';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web set kind: skipped (no playwright)'); process.exit(0); } }
const url = new URL('../apps/ui-test/index.html', import.meta.url).href;
const b = await chromium.launch(); const bad = []; let changes = 0;
for (const width of [700, 1280]) {
  const p = await b.newPage({ viewport: { width, height: 800 } });
  await p.goto(url); await p.waitForFunction(() => window.__test && window.__test.layout);
  // tabs with ids (layout version 2), as apps save them: contents are then keyed by the tab id, which setKind keeps (the page's own layout is version 1)
  await p.evaluate(() => {
    let n = 0; const walk = (a) => (a.tabs ? { ...a, tabs: a.tabs.map((t) => (typeof t === 'string' ? { id: `t${n++}`, kind: t } : t)) } : { ...a, a: walk(a.a), b: walk(a.b) });
    const { uiw } = window.__test; uiw.setLayout({ version: 2, root: walk(uiw.layout.root) });
  });
  const state = () => p.evaluate(() => [...document.querySelectorAll('.uw-area')].map((a) => {
    const r = a.getBoundingClientRect(), shown = [...a.querySelectorAll('.uw-body > .uw-content')].filter((e) => e.style.display !== 'none');
    shown.forEach((e) => { e.__n ??= (window.__count = (window.__count ?? 0) + 1); });
    return { path: a.dataset.path, rect: [r.x, r.y, r.width, r.height].map(Math.round).join(','), title: a.querySelector('.uw-tab.active')?.textContent ?? '', bodies: shown.map((e) => e.__n) };
  }));
  const paths = (await state()).map((a) => a.path);
  for (const path of paths) {
    const kinds = await p.evaluate((path) => [...document.querySelectorAll(`.uw-area[data-path="${path}"] .uw-kindrow`)].filter((k) => !k.disabled && !k.hasAttribute('aria-current')).map((k) => k.dataset.kind), path);
    for (const kind of [...new Set(kinds)]) {
      const before = await state(), was = before.find((a) => a.path === path);
      const row = p.locator(`.uw-area[data-path="${path}"] .uw-kindrow[data-kind="${kind}"]`).first();
      if (!(await row.count()) || await row.isDisabled() || await row.getAttribute('aria-current')) continue; // an earlier change took this kind
      await p.locator(`.uw-area[data-path="${path}"] .uw-kind-btn`).first().click(); await row.click();
      const after = await state(), now = after.find((a) => a.path === path); changes++;
      if (!now) { bad.push(`${width} ${path} -> ${kind}: the area is gone`); continue; }
      if (now.title === was.title) bad.push(`${width} ${path} -> ${kind}: the header still says "${was.title}"`);
      if (now.bodies.length !== 1) bad.push(`${width} ${path} -> ${kind}: ${now.bodies.length} contents shown`);
      if (now.bodies[0] === was.bodies[0]) bad.push(`${width} ${path} -> ${kind}: the contents are still those of "${was.title}"`);
      const moved = after.filter((a, i) => a.rect !== before[i]?.rect).map((a) => a.path); if (moved.length) bad.push(`${width} ${path} -> ${kind}: moved ${moved.join(' ')}`);
      const others = after.filter((a, i) => a.path !== path && a.bodies.join() !== before[i].bodies.join()); if (others.length) bad.push(`${width} ${path} -> ${kind}: other panels were remounted`);
    }
  }
  await p.close();
}
await b.close();
if (!changes) bad.push('no kind could be changed on the test page');
if (bad.length) { console.error('ui-web set kind FAILED', bad); process.exit(1); }
console.log(`ui-web set kind: ok (${changes} changes at 700 and 1280 px: header and contents change, nothing moves, no other panel is remounted)`);
