// Electron shell for the ui-core test app. `--smoke` runs hidden (no window shown), checks the drag handles with real
// input events, prints one JSON line and exits 0/1. Normal start opens the window (Dock / taskbar).
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const smoke = process.argv.includes('--smoke');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 860, show: !smoke, title: 'ui-core Test',
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  if (smoke) win.setContentSize(1280, 860);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  if (smoke) win.webContents.once('did-finish-load', () => runSmoke(win).then((r) => done(r), (e) => done({ ok: false, error: String(e) })));
  return win;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (win, code) => win.webContents.executeJavaScript(code);

async function drag(win, rect, dx, dy) {
  const x = Math.round(rect.x + rect.width / 2), y = Math.round(rect.y + rect.height / 2);
  const wc = win.webContents;
  wc.sendInputEvent({ type: 'mouseMove', x, y });
  wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 8; i++) { wc.sendInputEvent({ type: 'mouseMove', x: x + Math.round((dx * i) / 8), y: y + Math.round((dy * i) / 8), button: 'left' }); await sleep(15); }
  wc.sendInputEvent({ type: 'mouseUp', x: x + dx, y: y + dy, button: 'left', clickCount: 1 });
  await sleep(100);
}

async function runSmoke(win) {
  for (let i = 0; i < 100; i++) { if (await js(win, 'Boolean(window.__test && window.__test.layout)')) break; await sleep(100); }
  const rectOf = (sel) => js(win, `(()=>{const e=document.querySelector(${JSON.stringify(sel)});const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height}})()`);
  const checks = [];
  const check = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });

  const vpath = await js(win, `document.querySelector('.uw-flow-v > .uw-divider').dataset.path`);
  const ratio = () => js(win, `(()=>{let n=window.__test.layout.root;for(const c of ${JSON.stringify(vpath)})n=c==='a'?n.a:n.b;return n.ratio})()`);
  const r0 = await ratio();
  await drag(win, await rectOf('.uw-flow-v > .uw-divider'), 0, 90);
  const r1 = await ratio();
  check('vertical divider: drag down raises ratio', r1 > r0 + 0.1, [r0, r1]);

  const hr0 = await js(win, 'window.__test.layout.root.ratio');
  await drag(win, await rectOf('#uiweb > .uw-flow-h > .uw-divider'), -120, 0);
  const hr1 = await js(win, 'window.__test.layout.root.ratio');
  check('horizontal divider: drag left lowers ratio', hr1 < hr0 - 0.05, [hr0, hr1]);

  const rd = await rectOf('#rowdiv'), vp = await js(win, '[innerWidth, innerHeight]');
  const h0 = (await rectOf('#dbg')).height;
  await drag(win, await rectOf('#rowdiv'), 0, -100);
  const h1 = (await rectOf('#dbg')).height;
  check('log height: drag up makes the log taller', h1 > h0 + 60, { before: h0, after: h1, bar: rd, viewport: vp });

  const wasm = await js(win, 'document.querySelector("#badge").textContent');
  check('Rust core loaded', /wasm/.test(wasm), wasm);
  return { ok: checks.every((c) => c.pass), checks };
}

function done(result) { console.log('SMOKE ' + JSON.stringify(result)); app.exit(result.ok ? 0 : 1); }

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
