import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DESIGN,
  angleForProjection,
  createPartSet,
  mechanicalMeasurements,
  projectionLength,
  signedVolume
} from '../src/geometry.mjs';

test('projection equation matches exact reference values at h=12mm', () => {
  assert.ok(Math.abs(projectionLength(30) - 24) < 1e-12);
  assert.ok(Math.abs(projectionLength(25) - 28.39441899782998) < 1e-12);
  assert.ok(Math.abs(projectionLength(35) - 20.921361547453177) < 1e-12);
});

test('inverse angle calculation is consistent', () => {
  for (const angle of DESIGN.anglesDeg) {
    const length = projectionLength(angle);
    assert.ok(Math.abs(angleForProjection(length) - angle) < 1e-10);
  }
});

test('projection scales linearly with roller height', () => {
  assert.ok(Math.abs(projectionLength(25, 15) - projectionLength(25, 12) * 15 / 12) < 1e-12);
});

test('all named parts have positive signed volume and fit the print bed', () => {
  const parts = createPartSet();
  assert.equal(Object.keys(parts).length, 4);
  for (const [name, part] of Object.entries(parts)) {
    assert.ok(signedVolume(part.mesh) > 0, `${name} volume`);
    const xs = part.mesh.positions.map((p) => p[0]);
    const ys = part.mesh.positions.map((p) => p[1]);
    assert.ok(Math.max(...xs) - Math.min(...xs) <= DESIGN.limits.bedX, `${name} x bed fit`);
    assert.ok(Math.max(...ys) - Math.min(...ys) <= DESIGN.limits.bedY, `${name} y bed fit`);
  }
});

test('mechanical clearances and walls meet strict FDM limits', () => {
  const m = mechanicalMeasurements();
  for (const [name, value] of Object.entries(m.clearances)) {
    assert.ok(value >= DESIGN.limits.minClearance, `${name}: ${value}`);
  }
  for (const [name, value] of Object.entries(m.walls)) {
    assert.ok(value >= DESIGN.limits.minStructuralWall, `${name}: ${value}`);
  }
});

test('centering geometry supports the complete 12-50mm blade range', () => {
  const m = mechanicalMeasurements().bladeSupport;
  assert.equal(m.minWidth, 12);
  assert.equal(m.maxWidth, 50);
  assert.equal(m.minThickness, 1);
  assert.equal(m.maxThickness, 6);
  assert.ok(m.centeringEntryWidth >= 50);
  assert.ok(m.centeringExitWidth <= 12);
  assert.ok(m.bedWidth >= 50);
});

test('narrow central wedge is narrower than the tightest centering-rib throat', () => {
  const m = mechanicalMeasurements();
  assert.equal(DESIGN.wedge.width, 11);
  assert.equal(m.bladeSupport.centeringExitWidth, 12);
  assert.ok(m.clearances.wedgeCenteringRibClearance >= DESIGN.limits.minClearance);
  assert.ok(m.clearances.wedgeLowestFrontBraceClearance >= DESIGN.limits.minClearance);
  assert.ok(m.clearances.wedgeLowestBedClearance >= DESIGN.blade.minThickness);
});

test('roller bore and M6 axle geometry use the documented reference height', () => {
  assert.equal(DESIGN.rollerHeight, 12);
  assert.equal(DESIGN.carriage.bedTopZ, 12);
  assert.equal(DESIGN.carriage.bearingZ - DESIGN.roller.radius, 0);
  assert.equal(DESIGN.roller.boreRadius, 3.5);
  assert.equal(DESIGN.hardware.axleBolt.radius, 3);
  assert.equal(DESIGN.hardware.axleBolt.shaftLength, 100);
  assert.ok(DESIGN.roller.width / 2 + DESIGN.limits.minClearance <= DESIGN.carriage.railInnerX);
  assert.ok(DESIGN.carriage.bedYMax + DESIGN.limits.minClearance <= DESIGN.carriage.bearingY - DESIGN.roller.radius);
  assert.ok(DESIGN.hardware.axleBolt.shaftLength > DESIGN.carriage.width);
  assert.ok((DESIGN.carriage.bearingSlotYMax - DESIGN.carriage.bearingSlotYMin) / 2 - DESIGN.hardware.axleBolt.radius >= DESIGN.limits.minClearance);
});


