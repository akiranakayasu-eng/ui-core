// Design tokens: scales exist, 5 themes keep text 4.5:1 and borders 3:1 (contrast sets), densities do not clip, motion is 0 under reduced motion.
// node scripts/ui-web-tokens.mjs
import { createRequire } from 'node:module';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-web tokens: skipped (no playwright)'); process.exit(0); } }
const url = new URL('../apps/ui-test/index.html', import.meta.url).href;
const b = await chromium.launch();
const bad = [];
const lum = ([r, g, bl]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl); };
const ratio = (a, c) => { const x = lum(a), y = lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const themes = ['light', 'dark', 'contrast', 'contrast-light'];
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.goto(url); await p.waitForFunction(() => window.__test && window.__test.layout);
for (const th of themes) {
  const c = await p.evaluate((th) => {
    document.documentElement.setAttribute('data-uw-theme', th);
    const probe = document.createElement('div'); document.body.append(probe);
    const get = (name) => { probe.style.color = `var(${name})`; return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number); };
    const r = { surface: get('--uw-surface'), toolbar: get('--uw-toolbar'), text: get('--uw-text'), dim: get('--uw-text-dim'), border: get('--uw-border'), strong: get('--uw-border-strong'), accent: get('--uw-accent'), focus: get('--uw-focus'), active: get('--uw-active-text'), soft: get('--uw-accent-soft'), err: get('--uw-state-error'), errbg: get('--uw-state-error-bg') };
    probe.remove(); return r;
  }, th);
  const need = (name, got, min) => { if (got < min) bad.push(`${th}: ${name} ${got.toFixed(2)} < ${min}`); };
  need('text on surface', ratio(c.text, c.surface), 4.5);
  need('dim text on surface', ratio(c.dim, c.surface), 4.5);
  need('dim text on toolbar', ratio(c.dim, c.toolbar), 4.5);
  need('selected text on selected bg', ratio(c.active, c.soft), 4.5);
  need('error on its bg', ratio(c.err, c.errbg), 4.5);
  need('focus ring on surface', ratio(c.focus, c.surface), 3);
  need('strong border on surface', ratio(c.strong, c.surface), th.startsWith('contrast') ? 7 : 1.5);
  if (th.startsWith('contrast')) need('border on surface', ratio(c.border, c.surface), 7);
}
// scales exist
const names = ['space-1', 'space-5', 'font-1', 'font-5', 'line', 'radius-lg', 'shadow-soft', 'shadow-deep', 'border-w', 'focus-w', 'dur-fast', 'dur', 'dur-slow', 'state-hover', 'state-selected', 'state-disabled-opacity', 'state-error'];
const missing = await p.evaluate((n) => n.filter((k) => !getComputedStyle(document.documentElement).getPropertyValue('--uw-' + k).trim()), names);
if (missing.length) bad.push('missing tokens ' + missing.join(','));
// densities: nothing clipped, header height follows
for (const d of ['compact', 'default', 'roomy']) {
  for (const th of ['light', 'contrast']) {
    const r = await p.evaluate(([d, th]) => { document.documentElement.setAttribute('data-uw-theme', th); if (d === 'default') document.documentElement.removeAttribute('data-uw-density'); else document.documentElement.setAttribute('data-uw-density', d);
      return { h: Math.round(document.querySelector('.uw-tabs').getBoundingClientRect().height), sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, clip: [...document.querySelectorAll('.uw-tabs button')].filter((e) => e.offsetParent && e.scrollHeight > e.clientHeight + 1).length }; }, [d, th]);
    if (r.sw > 0 || r.clip) bad.push(`${d}/${th}: overflow ${r.sw} clip ${r.clip}`);
    if (th === 'light') (globalThis.hs ||= {})[d] = r.h;
  }
}
// 0.15.0: the panel heading is 24px (the hit-target floor), so compact and default may be equal; roomy is taller
if (!(hs.compact <= hs.default && hs.default < hs.roomy && hs.default <= 28)) bad.push('header height does not follow density ' + JSON.stringify(hs));
// reduced motion: duration tokens are 0
await p.emulateMedia({ reducedMotion: 'reduce' });
const dur = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--uw-dur').trim());
if (dur !== '0ms') bad.push('reduced motion: --uw-dur is ' + dur);
// prefers-contrast: more follows the contrast set when no theme is forced
const p2 = await b.newPage({ viewport: { width: 1000, height: 700 }, colorScheme: 'dark' });
await p2.emulateMedia({ contrast: 'more', colorScheme: 'dark' });
await p2.goto(url); await p2.waitForFunction(() => window.__test && window.__test.layout);
await p2.evaluate(() => document.documentElement.removeAttribute('data-uw-theme'));
const bw = await p2.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--uw-border-w').trim());
if (bw !== '2px') bad.push('prefers-contrast: more did not apply (' + bw + ')');
await b.close();
if (bad.length) { console.error('ui-web tokens FAILED\n' + bad.join('\n')); process.exit(1); }
console.log('ui-web tokens: ok (4 themes contrast, scales, 3 densities, reduced motion, prefers-contrast)');
