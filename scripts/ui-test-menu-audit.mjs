// Presses every entry of the ⋯ area menu (in every area) and of the menu bar, and checks that each one
// either works (state changes, or the operator reports "finished") or is disabled with a reason in its tooltip.
// Nothing may be silently ignored. Skips when playwright / chromium is not available.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
let chromium;
try { chromium = createRequire(import.meta.url)('playwright').chromium; }
catch { try { chromium = createRequire('/opt/node-tools/x.js')('playwright').chromium; } catch { console.log('ui-test menu audit: skipped (no playwright)'); process.exit(0); } }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(path.resolve('apps/ui-test/index.html')).href + '?view=classic');
await page.waitForFunction(() => window.__test && window.__test.layout);
const reset = async () => { await page.evaluate(() => window.__test.run('layout.workspace.reset', {})); await page.evaluate(() => window.__test.run('scene.object.add', {})); };
const state = () => page.evaluate(() => JSON.stringify([window.__test.layout, window.__test.activePath, window.__test.objs.length, window.__test.H.cur]));
const report = [];
await reset();
const nAreas = await page.$$eval('.area', (a) => a.length);
for (let a = 0; a < nAreas; a++) {
  await reset();
  const nItems = await page.$$eval(`.area:nth-of-type(1)`, () => 0).catch(() => 0);
  const count = await page.evaluate((i) => document.querySelectorAll('.area')[i].querySelectorAll('.mrow button, .mrow select').length, a);
  for (let k = 0; k < count; k++) {
    await reset();
    const info = await page.evaluate(([i, j]) => {
      const el = document.querySelectorAll('.area')[i].querySelectorAll('.mrow button, .mrow select')[j];
      return { tag: el.tagName, label: (el.textContent || el.title || '').trim().replace(/\s+/g, ' ').slice(0, 40), disabled: !!el.disabled, title: el.title, opts: el.tagName === 'SELECT' ? [...el.options].map((o) => o.value).filter(Boolean) : [] };
    }, [a, k]);
    const before = await state();
    const logs0 = await page.evaluate(() => window.__test.LOG.length);
    if (info.disabled) {
      assert.ok(/押せません|Not available|poll/.test(info.title) || info.title.length > 0, `area ${a} "${info.label}" is disabled without a reason`);
      report.push([`area ${a}`, info.label, 'disabled', info.title.slice(0, 50)]);
      continue;
    }
    const pick = async () => {
      const sum = page.locator('.area').nth(a).locator('.more > summary');
      await sum.click();
      const el = page.locator('.area').nth(a).locator('.mrow button, .mrow select').nth(k);
      if (info.tag === 'SELECT') await el.selectOption(info.opts[0]); else await el.click();
    };
    await pick();
    const after = await state();
    const newLogs = await page.evaluate((n) => window.__test.LOG.slice(n).map((l) => l.msg), logs0);
    const refused = newLogs.some((m) => /refused|cancelled/.test(m));
    const worked = before !== after || newLogs.some((m) => /finished|ok/.test(m));
    assert.ok(worked && !refused, `area ${a} "${info.label}" did nothing or was refused: ${JSON.stringify(newLogs)}`);
    report.push([`area ${a}`, info.label, 'works', '']);
  }
}
// menu bar
await reset();
const menus = await page.$$eval('.menu', (m) => m.length);
for (let m = 0; m < menus; m++) {
  const count = await page.evaluate((i) => document.querySelectorAll('.menu')[i].querySelectorAll('.mrows button, .items button, button[data-op]').length, m);
  for (let k = 0; k < count; k++) {
    await reset();
    const info = await page.evaluate(([i, j]) => {
      const el = document.querySelectorAll('.menu')[i].querySelectorAll('.mrows button, .items button, button[data-op]')[j];
      return { label: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), disabled: !!el.disabled, title: el.title, op: el.dataset.op };
    }, [m, k]);
    if (info.disabled) { assert.ok(info.title, `menu "${info.label}" disabled without a reason`); report.push([`menu ${m}`, info.label, 'disabled', info.title.slice(0, 50)]); continue; }
    const before = await state(); const logs0 = await page.evaluate(() => window.__test.LOG.length);
    await page.locator('.menu').nth(m).locator('.mb').click();
    await page.locator('.menu').nth(m).locator('button[data-op]').nth(k).click();
    const after = await state();
    const newLogs = await page.evaluate((n) => window.__test.LOG.slice(n).map((l) => l.msg), logs0);
    const ok = before !== after || newLogs.some((x) => /finished|running|modal/.test(x));
    assert.ok(ok && !newLogs.some((x) => /refused|cancelled/.test(x)), `menu ${m} "${info.label}" (${info.op}) did nothing: ${JSON.stringify(newLogs)}`);
    report.push([`menu ${m}`, info.label, 'works', '']);
  }
}
assert.deepEqual(errors, [], 'no page errors');
console.log(report.map((r) => r.join(' | ')).join('\n'));
console.log(`ui-test menu audit: ok (${report.filter((r) => r[2] === 'works').length} work, ${report.filter((r) => r[2] === 'disabled').length} disabled with a reason)`);
await browser.close();
