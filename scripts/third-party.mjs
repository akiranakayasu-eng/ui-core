// Lists the third-party Rust crates behind ui-core-uniffi (the Swift build) with their licences, and fails when a licence is not
// on the allow list. Needs crates.io (CI has it). node scripts/third-party.mjs [--md]  (--md prints the table for THIRD-PARTY.md)
import { execFileSync } from 'node:child_process';
const out = execFileSync('cargo', ['metadata', '--locked', '--format-version', '1', '--manifest-path', new URL('../crates/ui-core-uniffi/Cargo.toml', import.meta.url).pathname], { maxBuffer: 1 << 28 }).toString();
const meta = JSON.parse(out);
const pkgs = meta.packages.filter((p) => !p.name.startsWith('ui-core')).sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
const ok = /^(MIT|Apache-2\.0|MPL-2\.0|BSD-[23]-Clause|ISC|Unicode-3\.0|Unicode-DFS-2016|Zlib|0BSD|CC0-1\.0|Unlicense|LLVM-exception|BSL-1\.0)$/;
const bad = [];
const rows = pkgs.map((p) => {
  const lic = p.license || (p.license_file ? `(file ${p.license_file})` : 'UNKNOWN');
  const tokens = lic.replace(/[()]/g, ' ').split(/\s+(?:OR|AND|WITH)\s+|\s+|\//).filter(Boolean);
  const any = (lic.includes(' OR ') || lic.includes('/')) ? tokens.some((t) => ok.test(t)) : tokens.every((t) => ok.test(t));
  if (!any) bad.push(`${p.name} ${p.version}: ${lic}`);
  return { name: p.name, version: p.version, lic, repo: p.repository || '' };
});
if (process.argv.includes('--md')) { console.log('THIRDPARTY-BEGIN'); for (const r of rows) console.log(`| ${r.name} | ${r.version} | ${r.lic} | ${r.repo} |`); console.log('THIRDPARTY-END'); }
else console.log(`third-party: ${rows.length} crates; MPL-2.0: ${rows.filter((r) => r.lic.includes('MPL')).map((r) => r.name + ' ' + r.version).join(', ') || 'none'}`);
if (bad.length) { console.error('licences not on the allow list:\n' + bad.join('\n')); process.exit(1); }
