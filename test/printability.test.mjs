import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditMeshBuffer } from '../src/audit.mjs';
import { generateParts } from '../src/generate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const partNames = [
  'honeset_angle_stop_block',
  'honeset_carriage_body',
  'honeset_wide_roller',
  'honeset_clamp_wedge'
];

function assertDirectPrintableStl(file) {
  const audit = auditMeshBuffer(fs.readFileSync(file), path.basename(file, '.stl'));
  assert.deepEqual(audit.violations, [], path.basename(file));
  assert.equal(audit.metrics.components, 1, path.basename(file));
  assert.ok(Math.abs(audit.metrics.bounds.min[2]) <= 1e-6, `${path.basename(file)} zmin ${audit.metrics.bounds.min[2]}`);
  assert.ok(audit.metrics.bedContactArea > 1, `${path.basename(file)} bed contact ${audit.metrics.bedContactArea}`);
  assert.equal(audit.metrics.unsupportedOver45Area, 0, `${path.basename(file)} unsupported over-45 area`);
  return audit;
}

test('tracked binary STLs have real bed contact and zero unsupported over-45 area', () => {
  for (const name of partNames) {
    assertDirectPrintableStl(path.join(root, 'dist', 'stl', `${name}.stl`));
  }
});

test('freshly generated binary STLs preserve the same printability contract', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-printability-'));
  const { files } = generateParts(dir);
  for (const name of partNames) {
    assertDirectPrintableStl(files[name]);
  }
});

test('the roller prints axially upright on an annular end face with no sacrificial collar', () => {
  const audit = assertDirectPrintableStl(path.join(root, 'dist', 'stl', 'honeset_wide_roller.stl'));
  assert.ok(Math.abs(audit.metrics.bounds.size[0] - 20) < 1e-4);
  assert.ok(Math.abs(audit.metrics.bounds.size[1] - 20) < 1e-4);
  assert.ok(Math.abs(audit.metrics.bounds.size[2] - 60) < 1e-4);
  assert.ok(audit.metrics.bedContactArea > 270, `roller annular bed face ${audit.metrics.bedContactArea}`);
  assert.ok(audit.metrics.bedContactArea < 290, `roller bore leaves an annulus, not a full face: ${audit.metrics.bedContactArea}`);
});

test('the carriage no longer exposes the former suspended bed ceiling', () => {
  const audit = assertDirectPrintableStl(path.join(root, 'dist', 'stl', 'honeset_carriage_body.stl'));
  assert.equal(audit.metrics.unsupportedOver45Area, 0);
  assert.ok(audit.metrics.volume > 46000, `filled carriage volume ${audit.metrics.volume}`);
  assert.ok(audit.metrics.bedContactArea > 3600, `carriage bed contact ${audit.metrics.bedContactArea}`);
});
