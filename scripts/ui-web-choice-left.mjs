// A closed choice control wider than its text keeps the label at the start and ▾ at the end (never centred): node scripts/ui-web-choice-left.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web choice left: skipped (no playwright)'); process.exit(0); } }
const strip = (f) => readFileSync(new URL(`../packages/ui-web/${f}`, import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const src = `${strip('lang.js')}\n${strip('controls.js')}`;
const css = readFileSync(new URL('../packages/ui-web/ui-web.css', import.meta.url), 'utf8');
const b = await chromium.launch(); const bad = [];
const p = await b.newPage({ viewport: { width: 600, height: 400 } });
await p.setContent('<!doctype html><html><body style="margin:40px"><div id="h"></div></body></html>');
await p.addStyleTag({ content: css });
await p.addScriptTag({ content: `${src}\nwindow.__c = createChoiceButton({ value: 'a', options: [{value:'a',label:'Show order'},{value:'b',label:'Vortex'},{value:'c',label:'Wave'}], onChange(){} }); document.getElementById('h').append(window.__c);` });
await p.locator('#h button').first().click();
await p.evaluate(() => { const bt = document.querySelector('#h button'); bt.style.width = '360px'; bt.style.boxSizing = 'border-box'; });
const r = await p.evaluate(() => { const bt = document.querySelector('#h button'); const br = bt.getBoundingClientRect(); const lab = bt.querySelector('.uw-ctl-label'); const rg = document.createRange(); rg.selectNodeContents(lab.firstChild); const t = rg.getBoundingClientRect(); const ca = bt.querySelector('.uw-ctl-caret').getBoundingClientRect(); return { w: br.width, lead: t.left - br.left, trail: br.right - ca.right }; });
if (r.w < 300) bad.push(`not wide: ${r.w}`); if (r.lead > 16) bad.push(`label starts ${r.lead}px in (want <= 16)`); if (r.trail > 16) bad.push(`caret ${r.trail}px from the right edge (want <= 16)`);
await b.close();
if (bad.length) { console.error('ui-web choice left: FAIL\n' + bad.join('\n')); process.exit(1); }
console.log(`ui-web choice left: ok (wide ${Math.round(r.w)}px; label ${Math.round(r.lead)}px from the left, caret ${Math.round(r.trail)}px from the right)`);
