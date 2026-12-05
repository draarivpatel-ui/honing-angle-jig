import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPartSet } from '../src/geometry.mjs';
import { canonicalJson, createDimensionData } from '../src/dimensions.mjs';
import { generateParts } from '../src/generate.mjs';
import { parseBinarySTL, writeBinarySTL } from '../src/stl.mjs';

test('binary STL round trip preserves triangle count and coordinates', () => {
  const part = createPartSet().honeset_clamp_wedge;
  const buffer = writeBinarySTL(part.mesh, 'roundtrip');
  assert.equal(buffer.length, 84 + part.mesh.triangles.length * 50);
  const parsed = parseBinarySTL(buffer);
  assert.equal(parsed.triangleCount, part.mesh.triangles.length);
  assert.deepEqual(parsed.triangles[0].vertices.length, 3);
  for (const value of parsed.triangles.flatMap((t) => t.vertices.flat())) assert.ok(Number.isFinite(value));
});

test('generator output is deterministic across independent runs', () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-a-'));
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-b-'));
  const ra = generateParts(a);
  const rb = generateParts(b);
  assert.deepEqual(
    Object.fromEntries(Object.entries(ra.manifest.parts).map(([k, v]) => [k, v.sha256])),
    Object.fromEntries(Object.entries(rb.manifest.parts).map(([k, v]) => [k, v.sha256]))
  );
  assert.equal(ra.manifest.units, 'mm');
  assert.equal(Object.keys(ra.manifest.parts).length, 4);
});

test('generated STL files have exact binary lengths and no trailing bytes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-stl-'));
  const { manifest } = generateParts(dir);
  for (const part of Object.values(manifest.parts)) {
    const file = path.join(dir, part.filename);
    const size = fs.statSync(file).size;
    assert.equal(size, 84 + part.triangles * 50, part.filename);
    assert.doesNotThrow(() => parseBinarySTL(fs.readFileSync(file)));
  }
});

test('dimensions.json is canonical and byte reproducible across independent runs', () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-dimensions-a-'));
  const b = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-dimensions-b-'));
  generateParts(a);
  generateParts(b);
  const expected = canonicalJson(createDimensionData());
  const first = fs.readFileSync(path.join(a, 'dimensions.json'), 'utf8');
  const second = fs.readFileSync(path.join(b, 'dimensions.json'), 'utf8');
  assert.equal(first, expected);
  assert.equal(second, expected);
  assert.match(first, /"schema": "honeset25-30-dimensions\/v1"/);
  assert.match(first, /"part": "M6 x 100 mm hex-head bolt"/);
  assert.match(first, /"boreDiameter": 7/);
  assert.match(first, /No clamp force, slip resistance, repeatability, or safe holding capacity is claimed\./);
  assert.doesNotMatch(first, /0\.6000000000000014|24\.000000000000004|2\.8000000000000007/);
});

test('binary STL parser rejects truncated files', () => {
  const part = createPartSet().honeset_clamp_wedge;
  const buffer = writeBinarySTL(part.mesh, 'truncated').subarray(0, 100);
  assert.throws(() => parseBinarySTL(buffer), /length mismatch/);
});
