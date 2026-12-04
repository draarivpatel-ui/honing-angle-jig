import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const listing = fs.readFileSync(path.join(root, 'MAKERWORLD_LISTING.md'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

test('MakerWorld draft requires three real printed photos before upload', () => {
  assert.match(listing, /three real photographs of actual printed parts\/assembly/i);
  assert.match(listing, /Photo 1: real printed full set/);
  assert.match(listing, /Photo 2: real printed carriage/);
  assert.match(listing, /Photo 3: real printed stop block/);
});

test('MakerWorld draft avoids fake print claims, PII, and hardcoded local paths', () => {
  assert.match(listing, /zero fake print claims/i);
  assert.match(listing, /zero personal information/i);
  assert.match(listing, /zero hardcoded local paths/i);
  assert.doesNotMatch(listing, /[A-Za-z]:[\\/]/);
  assert.doesNotMatch(listing, /\/home\/|\/Users\//);
  assert.doesNotMatch(listing, /\b(tested and working|proven results?|perfectly tested)\b/i);
});

test('documentation honestly identifies draft print status', () => {
  assert.match(readme, /No physical print, competition submission, or measured sharpening result is claimed/);
  assert.match(readme, /draft, not yet print-validated/);
  assert.doesNotMatch(readme, /[A-Za-z]:[\\/]fleet[\\/]/);
});

test('documentation records verification commands and zero-dependency scope', () => {
  assert.match(readme, /node --test/);
  assert.match(readme, /No packages need to be installed/);
  assert.match(readme, /only the Node\.js standard library/);
});
