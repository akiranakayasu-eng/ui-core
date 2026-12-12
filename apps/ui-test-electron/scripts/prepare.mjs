// Copies the single source of the test page (apps/ui-test/index.html) next to the shell. No second copy is kept in git.
import { mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
mkdirSync(here('../app'), { recursive: true });
copyFileSync(here('../../ui-test/index.html'), here('../app/index.html'));
console.log('prepared app/index.html');
