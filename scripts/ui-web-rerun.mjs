// 0.15.0 (policy B, Akira 2026-12-15): the --uw-* values (sizes, type, surfaces) and the self-drawn 15px icon set, in real Chromium.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web rerun: skipped (no playwright)'); process.exit(0); } }
const browser = await chromium.launch();
const bad = [];
const want = {
  '--uw-font-body': '12.5px', '--uw-font-small': '10.5px', '--uw-font-section': '11px', '--uw-icon': '15px', '--uw-control': '22px', '--uw-hit': '24px',
  '--uw-row': '24px', '--uw-row-dense': '20px', '--uw-bar': '36px', '--uw-toolbar-h': '28px', '--uw-title': '24px',
  '--uw-pad-panel': '16px', '--uw-pad-view': '12px', '--uw-indent': '12px', '--uw-gap-icon': '4px',
};
const surfaces = {
  dark: { '--uw-bg': '#0d0d0d', '--uw-surface': '#141414', '--uw-field': '#262626', '--uw-hover': '#343434', '--uw-pressed': '#424242', '--uw-border': '#303030' },
  light: { '--uw-bg': '#f2f2f2', '--uw-surface': '#fafafa', '--uw-field': '#e6e6e6', '--uw-hover': '#d9d9d9', '--uw-pressed': '#cccccc', '--uw-border': '#d0d0d0' },
};
for (const scheme of ['dark', 'light']) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 }, colorScheme: scheme });
  await page.goto(pathToFileURL(path.resolve('apps/ui-test/index.html')).href);
  await page.waitForSelector('.uw-area');
  await page.evaluate((t) => document.documentElement.setAttribute('data-uw-theme', t), scheme);
  const vars = await page.evaluate((names) => { const st = getComputedStyle(document.querySelector('.uw-split') || document.documentElement); const out = {}; for (const n of names) { const probe = document.createElement('div'); probe.style.cssText = `position:absolute;visibility:hidden;color:var(${n});width:var(${n});`; document.body.append(probe); out[n] = [st.getPropertyValue(n).trim(), getComputedStyle(probe).color]; probe.remove(); } return out; }, [...Object.keys(want), ...Object.keys(surfaces[scheme])]);
  for (const [k, v] of Object.entries(want)) if (vars[k][0] !== v) bad.push(`${scheme}: ${k} is ${vars[k][0]} (want ${v})`);
  const hex = (rgb) => '#' + rgb.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  for (const [k, v] of Object.entries(surfaces[scheme])) { const got = hex(vars[k][1]); if (got !== v) bad.push(`${scheme}: ${k} is ${got} (want ${v})`); }
  // the icon set: every icon is a 15px svg with a 1px round line, drawn with currentColor
  const icons = await page.evaluate(() => UiWeb.ICON_NAMES.map((n) => { const s = UiWeb.createIcon(n); document.body.append(s); const r = s.getBoundingClientRect(); const o = { n, w: r.width, h: r.height, sw: s.getAttribute('stroke-width'), cap: s.getAttribute('stroke-linecap'), join: s.getAttribute('stroke-linejoin'), st: s.getAttribute('stroke'), vb: s.getAttribute('viewBox'), kids: s.children.length }; s.remove(); return o; }));
  if (icons.length < 15) bad.push(`${scheme}: icon set has only ${icons.length} icons`);
  for (const i of icons) if (i.w !== 15 || i.h !== 15 || i.sw !== '1' || i.cap !== 'round' || i.join !== 'round' || i.st !== 'currentColor' || i.vb !== '0 0 15 15' || !i.kids) bad.push(`${scheme}: icon ${i.n} breaks the 15px / 1px / round / currentColor spec (${JSON.stringify(i)})`);
  // the fold button in every panel header uses an icon
  const fold = await page.evaluate(() => [...document.querySelectorAll('.uw-fold')].map((b) => b.querySelector('svg.uw-icon')?.dataset.icon || null));
  if (!fold.length || fold.some((x) => !x)) bad.push(`${scheme}: a fold button has no icon (${fold})`);
  // type sizes used by the layout: only 10.5, 11, 12.5 (and the scale steps 12, 13, 15, 18 for headings)
  const sizes = await page.evaluate(() => [...new Set([...document.querySelectorAll('.uw-split *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize)))]);
  const okSizes = [10.5, 11, 12, 12.5, 13, 15, 16, 18];
  const odd = sizes.filter((s) => !okSizes.includes(s));
  if (odd.length) bad.push(`${scheme}: unexpected font sizes ${odd}`);
  await page.close();
}
await browser.close();
assert.deepEqual(bad, [], 'rerun-style tokens: ' + bad.join(' / '));
console.log('ui-web rerun: ok (sizes, type, three surfaces + divider in light and dark, 15px/1px icon set, fold icons, font sizes)');
