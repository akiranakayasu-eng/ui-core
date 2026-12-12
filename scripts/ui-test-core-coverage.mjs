// Fails when a core (wasm) entry is not used by the test app, so the test app always shows every core feature.
// Known gaps are listed in apps/ui-test/core-unused.txt; the list may only shrink.
import fs from 'node:fs';
const lib = fs.readFileSync('crates/ui-core-wasm/src/lib.rs', 'utf8');
const page = fs.readFileSync('apps/ui-test/index.html', 'utf8');
const known = new Set(fs.readFileSync('apps/ui-test/core-unused.txt', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')));
const entries = [...lib.matchAll(/(?:extern "C" fn |entry!\()(ui_[a-z_]+)/g)].map((m) => m[1]).filter((n) => !['ui_alloc', 'ui_free'].includes(n));
const unused = entries.filter((n) => !page.includes(n));
const bad = unused.filter((n) => !known.has(n));
const stale = [...known].filter((n) => !unused.includes(n));
if (bad.length) { console.error('core entries not used by apps/ui-test:', bad.join(', ')); process.exit(1); }
if (stale.length) { console.error('remove from core-unused.txt (now used):', stale.join(', ')); process.exit(1); }
console.log(`ui-test core coverage: ok (${entries.length - unused.length}/${entries.length} entries used; known gaps: ${[...known].join(', ') || 'none'})`);
