// A panel's tab note (an app's version / revision) sits right after its tabs, is monospaced, keeps its width and moves nothing: node scripts/ui-web-tabnote.mjs
import { createRequire } from 'node:module';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web tab note: skipped (no playwright)'); process.exit(0); } }
const url = new URL('../apps/ui-test/index.html', import.meta.url).href;
const b = await chromium.launch();
const bad = [];
for (const w of [1280, 700, 420]) {
  const p = await b.newPage({ viewport: { width: w, height: 700 } });
  await p.goto(url); await p.waitForFunction(() => window.__test && window.__test.layout);
  const snap = () => p.evaluate(() => { const a = document.querySelector('#uiweb .uw-area'); const n = a.querySelector('.uw-tab-note'); const tabs = [...a.querySelectorAll('.uw-tab')].map((t) => { const r = t.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.width * 10) / 10]; }); const nb = n && !n.hidden ? n.getBoundingClientRect() : null; const act = a.querySelector('.uw-tab.active').getBoundingClientRect(); return { text: n?.textContent ?? null, hidden: n?.hidden, font: n ? getComputedStyle(n).fontFamily : '', nx: nb ? Math.round(nb.x * 10) / 10 : null, nw: nb ? Math.round(nb.width * 10) / 10 : null, tabs, right: nb ? Math.round((nb.x - act.right) * 10) / 10 : null, insideList: !!n?.closest('.uw-tab-list') }; });
  const s0 = await snap();
  if (s0.text !== 'ui-test 0.23.0' || s0.hidden) bad.push(`${w}: note not shown (${s0.text})`);
  else {
    if (!/mono/i.test(s0.font)) bad.push(`${w}: note is not monospaced (${s0.font})`);
    if (!s0.insideList) bad.push(`${w}: note is not in the tab list`);
    if (w >= 700 && !(s0.right >= 0 && s0.right < 120)) bad.push(`${w}: note is not right after the tabs (gap ${s0.right})`);
    await p.evaluate(() => { window.__noteText = 'abc1234 · nodebase 0.99.9'; window.__test.uiw.refreshPanelActions(); });
    const s1 = await snap();
    if (s1.text !== 'abc1234 · nodebase 0.99.9') bad.push(`${w}: note text did not update (${s1.text})`);
    if (JSON.stringify(s1.tabs) !== JSON.stringify(s0.tabs) || s1.nw !== s0.nw || s1.nx !== s0.nx) bad.push(`${w}: changing the note moved something (${JSON.stringify([s0.nx, s0.nw])} → ${JSON.stringify([s1.nx, s1.nw])})`);
    await p.evaluate(() => { window.__noteText = ''; window.__test.uiw.refreshPanelActions(); });
    const s2 = await snap(); if (!s2.hidden) bad.push(`${w}: empty note stays visible`);
  }
  await p.close();
}
await b.close();
if (bad.length) { console.error('ui-web tab note: FAIL\n' + bad.join('\n')); process.exit(1); }
console.log('ui-web tab note: ok (after the tabs, monospaced, fixed width, empty hides; 1280 / 700 / 420)');
