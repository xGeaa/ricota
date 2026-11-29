#!/usr/bin/env node
/**
 * Verifies that every static t('key') used in src/ exists in every locale and
 * that both locales define the same keys. Dynamic keys (template literals)
 * are checked by prefix. Exit code 1 on problems (used in CI).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const locales = ['es', 'en'];
const data = Object.fromEntries(
  locales.map((l) => [l, JSON.parse(readFileSync(join(root, 'src/i18n/locales', `${l}.json`), 'utf8'))]),
);

const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
const keys = Object.fromEntries(locales.map((l) => [l, new Set(flatten(data[l]))]));
const has = (l, key) => keys[l].has(key) || keys[l].has(`${key}_one`) || keys[l].has(`${key}_other`);

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== '__tests__') walk(p);
    } else if (/\.(ts|tsx)$/.test(name)) files.push(p);
  }
};
walk(join(root, 'src'));

const problems = [];
const staticRe = /\bt\(\s*'([a-zA-Z0-9_.-]+)'/g;
const dynamicRe = /\bt\(\s*`([a-zA-Z0-9_.-]*)\$\{/g;
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(staticRe)) {
    for (const l of locales)
      if (!has(l, m[1])) problems.push(`${l}: missing "${m[1]}" (${file.replace(root + '/', '')})`);
  }
  for (const m of src.matchAll(dynamicRe)) {
    const prefix = m[1];
    for (const l of locales)
      if (![...keys[l]].some((k) => k.startsWith(prefix)))
        problems.push(`${l}: no keys under "${prefix}*" (${file.replace(root + '/', '')})`);
  }
}
for (const key of keys.es) if (!keys.en.has(key)) problems.push(`en: missing "${key}" (present in es)`);
for (const key of keys.en) if (!keys.es.has(key)) problems.push(`es: missing "${key}" (present in en)`);

const unique = [...new Set(problems)];
if (unique.length) {
  process.stderr.write(`${unique.join('\n')}\n✗ ${unique.length} i18n problems\n`);
  process.exit(1);
}
process.stdout.write(`✓ i18n: ${keys.es.size} keys, ${files.length} files checked\n`);
