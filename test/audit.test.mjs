import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditMeshBuffer, auditProject, formatAuditReport } from '../src/audit.mjs';
import { generateParts } from '../src/generate.mjs';

function makeProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'honeset-audit-'));
  generateParts(dir);
  return dir;
}

test('strict audit passes the generated artifact set', () => {
  const dir = makeProject();
  const report = auditProject(dir);
  assert.equal(report.ok, true, formatAuditReport(report));
  assert.equal(report.partsAudited, 4);
  assert.equal(report.checksFailed, 0);
  assert.equal(report.checksPassed, report.checksTotal);
  assert.equal(report.meshViolations, 0);
  assert.equal(report.totals.triangles, 6108);
});

test('audit detects a corrupted non-manifold STL', () => {
  const dir = makeProject();
  const file = path.join(dir, 'honeset_clamp_wedge.stl');
  const buffer = fs.readFileSync(file);
  buffer.writeFloatLE(buffer.readFloatLE(96) + 0.5, 96);
  fs.writeFileSync(file, buffer);
  const report = auditProject(dir);
  assert.equal(report.ok, false);
  assert.ok(report.meshViolations > 0);
  assert.ok(report.checksFailed > 0);
});

test('audit rejects non-positive signed volume', () => {
  const dir = makeProject();
  const file = path.join(dir, 'honeset_clamp_wedge.stl');
  const original = fs.readFileSync(file);
  const parsedTriangleCount = original.readUInt32LE(80);
  const copy = Buffer.from(original);
  // Reverse every triangle winding by swapping the second and third vertices.
  for (let t = 0; t < parsedTriangleCount; t++) {
    const base = 84 + t * 50;
    for (let j = 0; j < 3; j++) {
      const b = copy.readFloatLE(base + 18 + j * 4);
      const c = copy.readFloatLE(base + 30 + j * 4);
      copy.writeFloatLE(c, base + 18 + j * 4);
      copy.writeFloatLE(b, base + 30 + j * 4);
    }
  }
  fs.writeFileSync(file, copy);
  const meshAudit = auditMeshBuffer(copy, 'reversed');
  assert.ok(meshAudit.violations.some((v) => v.includes('non-positive') || v.includes('inconsistently oriented')));
});

test('audit report exposes stable machine-readable counts', () => {
  const report = auditProject(makeProject());
  assert.equal(typeof report.totals.edges, 'number');
  assert.equal(typeof report.totals.components, 'number');
  assert.equal(typeof report.checksTotal, 'number');
  assert.match(formatAuditReport(report), /checks: 40\/40 passed/);
});


