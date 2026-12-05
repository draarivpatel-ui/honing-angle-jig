import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAssemblyInterference } from '../src/audit.mjs';
import { analyzeMeshPair } from '../src/collision.mjs';
import { DESIGN, createPartSet, createWedgeTravelSweep, meshUnionBoxes, signedVolume } from '../src/geometry.mjs';

function pairById(report, id) {
  const pair = report.pairs.find((row) => row.id === id);
  assert.ok(pair, `missing ${id}`);
  return pair;
}

test('assembled carriage roller wedge and M6 axle pose has zero interference and positive clearance', () => {
  const report = auditAssemblyInterference();
  assert.equal(report.ok, true);
  assert.equal(report.pairs.length, 9);
  for (const pair of report.pairs.filter((row) => row.pose === 'assembled')) {
    assert.equal(pair.interferes, false, pair.id);
    assert.ok(pair.minDistance >= DESIGN.limits.minClearance, `${pair.id}: ${pair.minDistance}`);
  }
  assert.ok(Math.abs(pairById(report, 'assembly:honeset_carriage_body/honeset_wide_roller').minDistance - 1) < 1e-9);
  assert.ok(Math.abs(pairById(report, 'assembly:honeset_carriage_body/honeset_clamp_wedge').minDistance - 3) < 1e-9);
  assert.ok(Math.abs(pairById(report, 'assembly:honeset_carriage_body/honeset_m6_axle_hardware').minDistance - 0.5) < 1e-9);
  assert.ok(pairById(report, 'assembly:honeset_wide_roller/honeset_m6_axle_hardware').minDistance > 0.49);
});

test('full wedge yz travel sweep has zero interference with carriage roller and axle', () => {
  const report = auditAssemblyInterference();
  const travelPairs = report.pairs.filter((row) => row.pose === 'full-wedge-yz-travel-sweep');
  assert.equal(travelPairs.length, 3);
  for (const pair of travelPairs) {
    assert.equal(pair.interferes, false, pair.id);
    assert.ok(pair.minDistance >= DESIGN.limits.minClearance, `${pair.id}: ${pair.minDistance}`);
  }
  assert.ok(Math.abs(pairById(report, 'assembly-travel:honeset_clamp_wedge_sweep/honeset_carriage_body').minDistance - 1) < 1e-9);
  assert.ok(pairById(report, 'assembly-travel:honeset_clamp_wedge_sweep/honeset_wide_roller').minDistance > 2.6);
  assert.ok(pairById(report, 'assembly-travel:honeset_clamp_wedge_sweep/honeset_m6_axle_hardware').minDistance > 9.6);
});

test('wedge travel sweep is the convex yz translation envelope with positive volume', () => {
  const sweep = createWedgeTravelSweep();
  assert.deepEqual(sweep.spec.travel, { yMin: -4, yMax: 3, zMin: -2, zMax: 3 });
  assert.deepEqual(sweep.spec.profile, [[4, 13], [11, 13], [37, 16.2], [37, 24], [4, 24]]);
  assert.ok(signedVolume(sweep.mesh) > 0);
});

test('rear carriage geometry leaves the roller outside the rear corner blocks', () => {
  const carriage = createPartSet().honeset_carriage_body;
  const rearBlocks = carriage.spec.boxes.filter((box) => box.y[0] === 52 && box.y[1] === 58);
  assert.equal(rearBlocks.length, 2);
  const rollerOuterX = DESIGN.roller.width / 2;
  for (const box of rearBlocks) {
    const xGap = box.x[0] >= 0 ? box.x[0] - rollerOuterX : Math.abs(box.x[1]) - rollerOuterX;
    assert.ok(xGap >= DESIGN.limits.minClearance, `rear block x gap ${xGap}`);
  }
});

test('assembly audit fails on the former wide-wedge rib collision and high front brace', () => {
  const wideWedgeDesign = JSON.parse(JSON.stringify(DESIGN));
  wideWedgeDesign.wedge.width = 61.3;
  const wideReport = auditAssemblyInterference(wideWedgeDesign);
  assert.equal(wideReport.ok, false);
  assert.equal(pairById(wideReport, 'assembly-travel:honeset_clamp_wedge_sweep/honeset_carriage_body').interferes, true);

  const highBraceDesign = JSON.parse(JSON.stringify(DESIGN));
  highBraceDesign.carriage.frontBraceTopZ = 15;
  const braceReport = auditAssemblyInterference(highBraceDesign);
  assert.equal(braceReport.ok, false);
  assert.equal(pairById(braceReport, 'assembly:honeset_carriage_body/honeset_clamp_wedge').interferes, true);
});

test('mesh pair analysis detects surface intersection and full containment', () => {
  const base = meshUnionBoxes([{ x: [0, 2], y: [0, 2], z: [0, 2] }]);
  const overlapping = meshUnionBoxes([{ x: [1, 3], y: [0, 2], z: [0, 2] }]);
  const separated = meshUnionBoxes([{ x: [3, 4], y: [0, 2], z: [0, 2] }]);
  const outer = meshUnionBoxes([{ x: [0, 4], y: [0, 4], z: [0, 4] }]);
  const inner = meshUnionBoxes([{ x: [1, 2], y: [1, 2], z: [1, 2] }]);

  const overlapResult = analyzeMeshPair(base, overlapping);
  assert.equal(overlapResult.interferes, true);
  assert.equal(overlapResult.reason, 'surface-intersection');

  const separatedResult = analyzeMeshPair(base, separated);
  assert.equal(separatedResult.interferes, false);
  assert.ok(Math.abs(separatedResult.minDistance - 1) < 1e-9);

  const containmentResult = analyzeMeshPair(inner, outer);
  assert.equal(containmentResult.interferes, true);
  assert.equal(containmentResult.reason, 'first-inside-second');
});
