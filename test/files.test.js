import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { STRINGS } from '../js/i18n.js';

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));

test('offline list matches the real files', () => {
  const files = [...readFileSync(path('sw.js'), 'utf8').match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const file of files) if (file !== './') assert.ok(existsSync(path(file)), `${file} is listed but missing`);
  for (const dir of ['js', 'css', 'icons']) {
    for (const name of readdirSync(path(dir))) if (!name.startsWith('.')) assert.ok(files.includes(`${dir}/${name}`), `${dir}/${name} is not available offline`);
  }
});

test('English and Vietnamese have the same texts', () => {
  assert.deepEqual(Object.keys(STRINGS.vi).sort(), Object.keys(STRINGS.en).sort());
  for (const key of ['pieces', 'how']) assert.equal(STRINGS.vi[key].length, STRINGS.en[key].length, key);
});
