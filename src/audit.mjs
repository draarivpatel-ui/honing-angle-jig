import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DESIGN, createAssemblyParts, createWedgeTravelSweep, mechanicalMeasurements, projectionLength } from './geometry.mjs';
import { canonicalJson, createDimensionData } from './dimensions.mjs';
import { analyzePreparedPair, prepareMesh } from './collision.mjs';
import { parseBinarySTL } from './stl.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultStlDir = path.join(root, 'dist', 'stl');

function keyPoint(p) {
  return p.map((v) => v.toFixed(6)).join(',');
}

function numericGeometry(triangles) {
  let volume = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let degenerate = 0;
  let nonFinite = 0;
  let normalMismatch = 0;
  const edges = new Map();

  for (const tri of triangles) {
    const [a, b, c] = tri.vertices;
    for (const p of [a, b, c]) {
      for (let i = 0; i < 3; i++) {
        if (!Number.isFinite(p[i])) nonFinite++;
        min[i] = Math.min(min[i], p[i]);
        max[i] = Math.max(max[i], p[i]);
      }
    }
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;

    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const area2 = Math.hypot(n[0], n[1], n[2]);
    if (area2 < 1e-7) degenerate++;
    else {
      const stored = tri.normal;
      const dot = (stored[0] * n[0] + stored[1] * n[1] + stored[2] * n[2]) / ((Math.hypot(stored[0], stored[1], stored[2]) || 1) * area2);
      if (dot < 0.999) normalMismatch++;
    }

    const ids = [a, b, c].map(keyPoint);
    for (let i = 0; i < 3; i++) {
      const from = ids[i];
      const to = ids[(i + 1) % 3];
      const key = [from, to].sort().join('|');
      if (!edges.has(key)) edges.set(key, { count: 0, directions: new Set() });
      const edge = edges.get(key);
      edge.count++;
      edge.directions.add(`${from}->${to}`);
    }
  }

  let nonManifoldEdges = 0;
  let inconsistentOrientedEdges = 0;
  for (const edge of edges.values()) {
    if (edge.count !== 2) nonManifoldEdges++;
    else if (edge.directions.size !== 2) inconsistentOrientedEdges++;
  }
  return {
    volume,
    bounds: { min, max, size: max.map((v, i) => v - min[i]) },
    degenerate,
    nonFinite,
    normalMismatch,
    edgeCount: edges.size,
    nonManifoldEdges,
    inconsistentOrientedEdges
  };
}

function componentCount(triangles) {
  const pointIndex = new Map();
  const parents = [];
  const find = (x) => {
    while (parents[x] !== x) {
      parents[x] = parents[parents[x]];
      x = parents[x];
    }
    return x;
  };
  const unite = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parents[rb] = ra;
  };
  const pid = (p) => {
    const k = keyPoint(p);
    if (!pointIndex.has(k)) {
      pointIndex.set(k, parents.length);
      parents.push(parents.length);
    }
    return pointIndex.get(k);
  };
  for (const tri of triangles) {
    const ids = tri.vertices.map(pid);
    unite(ids[0], ids[1]);
    unite(ids[1], ids[2]);
  }
  return new Set([...pointIndex.values()].map(find)).size;
}

function printabilityMetrics(triangles, zmin) {
  let bedContactArea = 0;
  let unsupportedOver45Area = 0;
  let maxDownwardAngle = -90;
  for (const tri of triangles) {
    const [a, b, c] = tri.vertices;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const doubleArea = Math.hypot(n[0], n[1], n[2]);
    if (doubleArea < 1e-12) continue;
    const area = doubleArea / 2;
    const nx = n[0] / doubleArea;
    const ny = n[1] / doubleArea;
    const nz = n[2] / doubleArea;
    const atBed = tri.vertices.every((p) => Math.abs(p[2] - zmin) <= 1e-5);
    if (atBed && nz < -0.999) {
      bedContactArea += area;
      continue;
    }
    const angle = Math.atan2(-nz, Math.hypot(nx, ny)) * 180 / Math.PI;
    maxDownwardAngle = Math.max(maxDownwardAngle, angle);
    if (angle > 45 + 1e-7) unsupportedOver45Area += area;
  }
  return { bedContactArea, unsupportedOver45Area, maxDownwardAngle };
}

export function auditMeshBuffer(buffer, name) {
  const violations = [];
  let parsed;
  try {
    parsed = parseBinarySTL(buffer);
  } catch (error) {
    return { name, violations: [`STL parse failure: ${error.message}`], metrics: null };
  }
  const metrics = numericGeometry(parsed.triangles);
  metrics.triangles = parsed.triangleCount;
  metrics.components = componentCount(parsed.triangles);
  Object.assign(metrics, printabilityMetrics(parsed.triangles, metrics.bounds.min[2]));
  if (metrics.nonFinite !== 0) violations.push(`${metrics.nonFinite} non-finite coordinates`);
  if (metrics.degenerate !== 0) violations.push(`${metrics.degenerate} degenerate triangles`);
  if (metrics.normalMismatch !== 0) violations.push(`${metrics.normalMismatch} facet normals disagree with winding`);
  if (metrics.nonManifoldEdges !== 0) violations.push(`${metrics.nonManifoldEdges} non-manifold/open edge records`);
  if (metrics.inconsistentOrientedEdges !== 0) violations.push(`${metrics.inconsistentOrientedEdges} inconsistently oriented edge pairs`);
  if (!(metrics.volume > 0)) violations.push(`non-positive signed volume ${metrics.volume}`);
  return { name, violations, metrics };
}

function addCheck(checks, id, pass, detail) {
  checks.push({ id, pass: Boolean(pass), detail });
}

function pairPass(result, minimumClearance) {
  return !result.interferes && result.minDistance >= minimumClearance;
}

function pairDetail(result, minimumClearance) {
  if (result.interferes) return `${result.reason}; witness=${JSON.stringify(result.witness)}`;
  return `minimum separation ${result.minDistance.toFixed(3)} mm >= ${minimumClearance.toFixed(3)} mm across ${result.evaluatedPairs} evaluated triangle pairs`;
}

export function auditAssemblyInterference(design = DESIGN) {
  const assembly = createAssemblyParts(design);
  // The stop block is spaced for visualization only; the mechanical assembly
  // checks cover the carriage, roller, wedge, and simplified M6 axle cylinder.
  const names = ['honeset_carriage_body', 'honeset_wide_roller', 'honeset_clamp_wedge', 'honeset_m6_axle_hardware'];
  const prepared = Object.fromEntries(names.map((name) => [name, prepareMesh(assembly[name].mesh)]));
  const pairs = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const first = names[i];
      const second = names[j];
      pairs.push({
        id: `assembly:${first}/${second}`,
        pose: 'assembled',
        first,
        second,
        ...analyzePreparedPair(prepared[first], prepared[second])
      });
    }
  }

  const sweep = prepareMesh(createWedgeTravelSweep(design).mesh);
  for (const other of ['honeset_carriage_body', 'honeset_wide_roller', 'honeset_m6_axle_hardware']) {
    pairs.push({
      id: `assembly-travel:honeset_clamp_wedge_sweep/${other}`,
      pose: 'full-wedge-yz-travel-sweep',
      first: 'honeset_clamp_wedge_sweep',
      second: other,
      ...analyzePreparedPair(sweep, prepared[other])
    });
  }
  return {
    minimumClearance: design.limits.minClearance,
    ok: pairs.every((result) => pairPass(result, design.limits.minClearance)),
    pairs
  };
}

export function auditProject(stlDirectory = defaultStlDir, options = {}) {
  const checks = [];
  const manifestPath = path.join(stlDirectory, 'design-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const measurements = mechanicalMeasurements(DESIGN);
  const meshAudits = [];

  for (const [partName, part] of Object.entries(manifest.parts)) {
    const file = path.join(stlDirectory, part.filename);
    const audit = auditMeshBuffer(fs.readFileSync(file), partName);
    meshAudits.push(audit);
    addCheck(checks, `${partName}:watertight-manifold`, audit.violations.length === 0, audit.violations.length ? audit.violations.join('; ') : `${audit.metrics.edgeCount} undirected edges, zero topology defects`);
    addCheck(checks, `${partName}:positive-volume`, audit.metrics.volume > 0, `${audit.metrics.volume.toFixed(3)} mm^3`);
    addCheck(checks, `${partName}:single-shell`, audit.metrics.components === 1, `${audit.metrics.components} connected shell(s)`);
    const actualHash = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    addCheck(checks, `${partName}:manifest-sha256`, actualHash === part.sha256, actualHash === part.sha256 ? actualHash : `expected ${part.sha256}, got ${actualHash}`);
    addCheck(checks, `${partName}:bed-fit-x`, audit.metrics.bounds.size[0] <= DESIGN.limits.bedX, `${audit.metrics.bounds.size[0].toFixed(3)} mm <= ${DESIGN.limits.bedX} mm`);
    addCheck(checks, `${partName}:bed-fit-y`, audit.metrics.bounds.size[1] <= DESIGN.limits.bedY, `${audit.metrics.bounds.size[1].toFixed(3)} mm <= ${DESIGN.limits.bedY} mm`);
    addCheck(checks, `${partName}:zmin-zero`, Math.abs(audit.metrics.bounds.min[2]) <= 1e-6, `zmin=${audit.metrics.bounds.min[2].toFixed(6)} mm`);
    addCheck(checks, `${partName}:bed-contact`, audit.metrics.bedContactArea > 1, `${audit.metrics.bedContactArea.toFixed(3)} mm^2 planar bed contact`);
    addCheck(checks, `${partName}:unsupported-over45-zero`, audit.metrics.unsupportedOver45Area <= 1e-6, `${audit.metrics.unsupportedOver45Area.toFixed(6)} mm^2 unsupported over 45 deg`);
  }

  for (const { angleDeg, length } of measurements.projectionLengths) {
    const expected = projectionLength(angleDeg, DESIGN.rollerHeight);
    const manifestRow = manifest.measurements.projectionLengths.find((row) => row.angleDeg === angleDeg);
    addCheck(checks, `angle-${angleDeg}:projection-equation`, Math.abs(length - expected) <= 1e-9 && Math.abs(manifestRow.length - expected) <= 1e-9, `L=${length.toFixed(9)} mm from ${DESIGN.rollerHeight}/sin(${angleDeg}°)`);
  }

  for (const [name, value] of Object.entries(measurements.clearances)) {
    addCheck(checks, `clearance:${name}`, value >= DESIGN.limits.minClearance, `${value.toFixed(3)} mm >= ${DESIGN.limits.minClearance} mm`);
  }
  for (const [name, value] of Object.entries(measurements.walls)) {
    addCheck(checks, `wall:${name}`, value >= DESIGN.limits.minStructuralWall, `${value.toFixed(3)} mm >= ${DESIGN.limits.minStructuralWall} mm`);
  }

  const assemblyInterference = auditAssemblyInterference(DESIGN);
  for (const result of assemblyInterference.pairs) {
    addCheck(
      checks,
      result.id,
      pairPass(result, DESIGN.limits.minClearance),
      pairDetail(result, DESIGN.limits.minClearance)
    );
  }

  addCheck(checks, 'blade-range:minimum', measurements.bladeSupport.centeringExitWidth <= DESIGN.blade.minWidth && measurements.bladeSupport.bedWidth >= DESIGN.blade.minWidth, `${DESIGN.blade.minWidth} mm blade is inside centering range`);
  addCheck(checks, 'blade-range:maximum', measurements.bladeSupport.centeringEntryWidth >= DESIGN.blade.maxWidth && measurements.bladeSupport.bedWidth >= DESIGN.blade.maxWidth, `${DESIGN.blade.maxWidth} mm blade is inside centering range`);
  addCheck(checks, 'manifest:units', manifest.units === 'mm', `units=${manifest.units}`);
  const dimensionsPath = path.join(stlDirectory, 'dimensions.json');
  const expectedDimensions = canonicalJson(createDimensionData(DESIGN));
  const actualDimensions = fs.existsSync(dimensionsPath) ? fs.readFileSync(dimensionsPath, 'utf8') : '';
  const dimensionsMatch = actualDimensions === expectedDimensions;
  addCheck(
    checks,
    'dimensions:canonical-byte-reproducible',
    dimensionsMatch && manifest.dimensionsJson?.sha256 === crypto.createHash('sha256').update(expectedDimensions).digest('hex'),
    dimensionsMatch ? crypto.createHash('sha256').update(expectedDimensions).digest('hex') : 'dimensions.json differs from canonical generated bytes'
  );
  addCheck(checks, 'manifest:no-hardcoded-local-paths', !JSON.stringify(manifest).includes(stlDirectory) && !/[A-Za-z]:\\/.test(JSON.stringify(manifest)), 'manifest stores relative filenames only');

  if (options.extraChecks) checks.push(...options.extraChecks);
  const passed = checks.filter((check) => check.pass).length;
  const failed = checks.length - passed;
  const totals = meshAudits.reduce((acc, audit) => {
    acc.triangles += audit.metrics?.triangles ?? 0;
    acc.edges += audit.metrics?.edgeCount ?? 0;
    acc.components += audit.metrics?.components ?? 0;
    acc.volumeMm3 += audit.metrics?.volume ?? 0;
    return acc;
  }, { triangles: 0, edges: 0, components: 0, volumeMm3: 0 });

  return {
    schema: 'honeset25-30-audit/v1',
    ok: failed === 0 && meshAudits.every((audit) => audit.violations.length === 0),
    partsAudited: meshAudits.length,
    checksTotal: checks.length,
    checksPassed: passed,
    checksFailed: failed,
    meshViolations: meshAudits.reduce((sum, audit) => sum + audit.violations.length, 0),
    totals,
    meshAudits,
    assemblyInterference,
    checks
  };
}

export function formatAuditReport(report) {
  const lines = [
    `HoneSet audit: ${report.ok ? 'PASS' : 'FAIL'}`,
    `parts audited: ${report.partsAudited}`,
    `checks: ${report.checksPassed}/${report.checksTotal} passed, ${report.checksFailed} failed`,
    `mesh violations: ${report.meshViolations}`,
    `triangles: ${report.totals.triangles}; manifold edge records: ${report.totals.edges}; shells/components: ${report.totals.components}`
  ];
  for (const check of report.checks.filter((row) => !row.pass)) lines.push(`FAIL ${check.id}: ${check.detail}`);
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const report = auditProject();
  fs.writeFileSync(path.join(defaultStlDir, 'audit-report.json'), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(formatAuditReport(report));
  process.exitCode = report.ok ? 0 : 1;
}


