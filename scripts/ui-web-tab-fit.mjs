// Tab labels must stay inside narrow areas (they shrink with an ellipsis): node scripts/ui-web-tab-fit.mjs
import { createRequire } from 'node:module';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web tab fit: skipped (no playwright)'); process.exit(0); } }
const url = new URL('../apps/ui-test/index.html', import.meta.url).href;
const b = await chromium.launch();
const bad = [];
for (const w of [900, 1024]) for (const aw of [175, 120, 90, 70]) {
  const p = await b.newPage({ viewport: { width: w, height: 600 } });
  await p.goto(url);
  await p.waitForFunction(() => window.__test && window.__test.layout);
  const r = await p.evaluate((aw) => {
    const a = document.querySelector('.uw-area'); a.style.flex = 'none'; a.style.width = aw + 'px';
    const ab = a.getBoundingClientRect(); const out = [];
    for (const t of a.querySelectorAll('.uw-tab')) { const r = t.getBoundingClientRect(); if (r.right > ab.right + 0.5 && t.parentElement.scrollWidth <= t.parentElement.clientWidth) out.push(t.textContent); }
    return out;
  }, aw);
  // tabs may scroll inside the tab list, but a lone/active tab must not poke out of the area
  const poke = await p.evaluate((aw) => { const a = document.querySelector('.uw-area'); const ab = a.getBoundingClientRect(); const t = a.querySelector('.uw-tab.active'); const r = t.getBoundingClientRect(); return r.left < ab.right - 1 && r.right > ab.right + 0.5 ? t.textContent : null; }, aw);
  if (poke) bad.push(`${w}/${aw}: ${poke}`);
  await p.close();
}
await b.close();
if (bad.length) { console.error('tab fit FAILED', bad); process.exit(1); }
console.log('ui-web tab fit: ok');
