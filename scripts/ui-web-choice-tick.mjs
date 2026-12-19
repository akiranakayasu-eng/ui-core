// The choice list (pull-down) has no empty tick column: every label starts at the row's own left padding, and only the chosen row carries a ✓, after its label: node scripts/ui-web-choice-tick.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web choice tick: skipped (no playwright)'); process.exit(0); } }
const strip = (f) => readFileSync(new URL(`../packages/ui-web/${f}`, import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const src = `${strip('lang.js')}\n${strip('controls.js')}`;
const css = readFileSync(new URL('../packages/ui-web/ui-web.css', import.meta.url), 'utf8');
const b = await chromium.launch(); const bad = [];
const p = await b.newPage({ viewport: { width: 600, height: 400 } });
await p.setContent('<!doctype html><html><body style="margin:40px"><div id="h"></div></body></html>');
await p.addStyleTag({ content: css });
await p.addScriptTag({ content: `${src}\nwindow.__c = createChoiceButton({ value: 'a', options: [{value:'a',label:'Show order'},{value:'b',label:'Vortex'},{value:'c',label:'Wave'}], onChange(){} }); document.getElementById('h').append(window.__c);` });
await p.locator('#h button').first().click();
const r = await p.evaluate(() => [...document.querySelectorAll('.uw-ctl-opt')].map((o) => { const rr = o.getBoundingClientRect(), t = o.firstElementChild.getBoundingClientRect(); return { sel: o.getAttribute('aria-selected') === 'true', lead: Math.round(t.left - rr.left), n: o.children.length, text: o.textContent }; }));
const pad = Math.min(...r.map((x) => x.lead));
for (const x of r) { if (x.lead > pad + 1) bad.push(`label of "${x.text}" starts ${x.lead}px in (want ${pad}px: no tick column)`); if (x.sel !== (x.n === 2)) bad.push(`tick only on the chosen row: "${x.text}"`); }
if (r.length !== 3 || !r[0].text.endsWith('✓')) bad.push(`unexpected list ${JSON.stringify(r)}`);
await b.close();
if (bad.length) { console.error('ui-web choice tick: FAIL\n' + bad.join('\n')); process.exit(1); }
console.log('ui-web choice tick: ok (no empty tick column; ✓ only on the chosen row, after the label)');
