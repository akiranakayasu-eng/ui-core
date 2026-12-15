// Embeds the ui-web renderer and stylesheet into apps/ui-test/index.html (the page is one self-contained file).
//   node scripts/build-ui-test.mjs            rewrite the embedded copies
//   node scripts/build-ui-test.mjs --check    fail if they are out of date (CI)
//   node scripts/build-ui-test.mjs --wasm f   also embed the wasm file f (base64)
import fs from 'node:fs';
const args = process.argv.slice(2);
const page = 'apps/ui-test/index.html';
let html = fs.readFileSync(page, 'utf8');
const render = fs.readFileSync('packages/ui-web/render.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const widgets = fs.readFileSync('packages/ui-web/widgets.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const icons = fs.readFileSync('packages/ui-web/icons.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const controls = fs.readFileSync('packages/ui-web/controls.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const presets = fs.readFileSync('packages/ui-web/presets.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const presetBar = fs.readFileSync('packages/ui-web/preset-bar.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const palette = fs.readFileSync('packages/ui-web/palette.js', 'utf8').replace(/^export /gm, '').replace(/^import .*;\r?\n/gm, '');
const lang = fs.readFileSync('packages/ui-web/lang.js', 'utf8').replace(/^export /gm, '');
const css = fs.readFileSync('packages/ui-web/ui-web.css', 'utf8');
const js = `const UiWeb=(()=>{\n${lang}\n${icons}\n${render}\n${widgets}\n${controls}\n${presets}\n${presetBar}\n${palette}\nreturn {createCommandPalette,searchCommands,createAutosave,snapRatio,createPresets,createPresetBar,createRenderer,areaPaths,nodeAt,ratioFromDrag,scrubValue,keyValue,nextChoice,createActionButton,createToggleButton,createChoiceButton,createIcon,ICON_NAMES,ICON_SIZE};\n})();`;
const swap = (text, tag, body) => {
  const re = new RegExp(`(/\\*${tag}:BEGIN\\*/)[\\s\\S]*?(/\\*${tag}:END\\*/)`);
  if (!re.test(text)) throw new Error(`marker ${tag} missing in ${page}`);
  return text.replace(re, (_, a, b) => `${a}\n${body}\n${b}`);
};
let next = swap(swap(html, 'UIWEB-CSS', css), 'UIWEB-JS', js);
const w = args.indexOf('--wasm');
if (w >= 0) {
  const b64 = fs.readFileSync(args[w + 1]).toString('base64');
  next = next.replace(/const WASM_B64="[A-Za-z0-9+/=]*"/, () => `const WASM_B64="${b64}"`);
}
if (args.includes('--check')) {
  if (next !== html) { console.error('apps/ui-test/index.html is out of date: run node scripts/build-ui-test.mjs'); process.exit(1); }
  console.log('ui-test build: up to date');
} else {
  fs.writeFileSync(page, next);
  console.log('ui-test build: written');
}
