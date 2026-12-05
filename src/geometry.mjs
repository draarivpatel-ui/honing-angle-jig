/** Core parametric geometry for HoneSet 25/30. Units are millimetres. */

export const DESIGN = Object.freeze({
  name: 'HoneSet 25/30',
  rollerHeight: 12,
  anglesDeg: Object.freeze([25, 30, 35]),
  blade: Object.freeze({ minWidth: 12, maxWidth: 50, minThickness: 1, maxThickness: 6 }),
  limits: Object.freeze({ minClearance: 0.35, minStructuralWall: 2.4, bedX: 180, bedY: 180 }),
  stop: Object.freeze({ width: 78, baseDepth: 38, baseThickness: 6, riserHeight: 12, laneWidth: 26 }),
  carriage: Object.freeze({
    width: 88,
    depth: 58,
    railInnerX: 31,
    railOuterX: 44,
    railBottomZ: 3,
    railTopZ: 24,
    bedWidth: 60,
    bedYMin: 6,
    bedYMax: 36,
    bedZMin: 3,
    bedTopZ: 12,
    bearingY: 48,
    bearingZ: 10,
    bearingSlotYMin: 44.4,
    bearingSlotYMax: 51.6,
    bearingSlotFloorTopZ: 6.5,
    frontBraceTopZ: 12
  }),
  roller: Object.freeze({ radius: 10, width: 60, boreRadius: 3.5, segments: 48 }),
  hardware: Object.freeze({
    axleBolt: Object.freeze({ quantity: 1, size: 'M6 x 100 mm', nominalDiameter: 6, shaftLength: 100, radius: 3 }),
    hexNut: Object.freeze({ quantity: 1, size: 'M6' }),
    flatWasher: Object.freeze({ quantity: 2, size: 'M6', nominalThickness: 1.5 })
  }),
  wedge: Object.freeze({
    width: 11,
    yMin: 8,
    yMax: 34,
    frontBottomZ: 15,
    rearBottomZ: 18.2,
    topZ: 21,
    travel: Object.freeze({ yMin: -4, yMax: 3, zMin: -2, zMax: 3 })
  })
});

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function projectionLength(angleDeg, rollerHeight = DESIGN.rollerHeight) {
  return rollerHeight / Math.sin(degToRad(angleDeg));
}

export function angleForProjection(length, rollerHeight = DESIGN.rollerHeight) {
  return (Math.asin(rollerHeight / length) * 180) / Math.PI;
}

export function round_mm(value, places = 3) {
  const scale = 10 ** places;
  return Math.round((value + Number.EPSILON) * scale) / scale;
}

export function emptyMesh() {
  return { positions: [], triangles: [] };
}

export function addVertex(mesh, x, y, z) {
  mesh.positions.push([x, y, z]);
  return mesh.positions.length - 1;
}

export function addTriangle(mesh, a, b, c) {
  mesh.triangles.push([a, b, c]);
}

export function addQuad(mesh, a, b, c, d) {
  addTriangle(mesh, a, b, c);
  addTriangle(mesh, a, c, d);
}

export function cloneMesh(mesh) {
  return { positions: mesh.positions.map((p) => [...p]), triangles: mesh.triangles.map((t) => [...t]) };
}

export function transformMesh(mesh, transform) {
  const out = cloneMesh(mesh);
  out.positions = out.positions.map((p) => transform(p));
  return out;
}

export function rotateMeshX(mesh, radians) {
  const c0 = Math.cos(radians);
  const s0 = Math.sin(radians);
  const c = Math.abs(c0) < 1e-15 ? 0 : c0;
  const s = Math.abs(s0) < 1e-15 ? 0 : s0;
  return transformMesh(mesh, ([x, y, z]) => [x, c * y - s * z, s * y + c * z]);
}

export function rotateMeshY(mesh, radians) {
  const c0 = Math.cos(radians);
  const s0 = Math.sin(radians);
  const c = Math.abs(c0) < 1e-15 ? 0 : c0;
  const s = Math.abs(s0) < 1e-15 ? 0 : s0;
  return transformMesh(mesh, ([x, y, z]) => [c * x + s * z, y, -s * x + c * z]);
}

export function normalizeMeshToBuildPlate(mesh) {
  const min = [Infinity, Infinity, Infinity];
  for (const p of mesh.positions) for (let i = 0; i < 3; i++) min[i] = Math.min(min[i], p[i]);
  return transformMesh(mesh, ([x, y, z]) => [x - min[0], y - min[1], z - min[2]]);
}
export function combineMeshes(...meshes) {
  const out = emptyMesh();
  for (const mesh of meshes) {
    const offset = out.positions.length;
    out.positions.push(...mesh.positions.map((p) => [...p]));
    for (const tri of mesh.triangles) out.triangles.push([tri[0] + offset, tri[1] + offset, tri[2] + offset]);
  }
  return out;
}

export function triangleNormal(a, b, c) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

export function signedVolume(mesh) {
  let volume = 0;
  for (const [ia, ib, ic] of mesh.triangles) {
    const a = mesh.positions[ia];
    const b = mesh.positions[ib];
    const c = mesh.positions[ic];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
}

export function normalizeWinding(mesh) {
  if (signedVolume(mesh) < 0) {
    mesh.triangles = mesh.triangles.map(([a, b, c]) => [a, c, b]);
  }
  return mesh;
}

function uniqueSorted(values) {
  return [...new Set(values.map((v) => Object.is(v, -0) ? 0 : v))].sort((a, b) => a - b);
}

/**
 * Exact boundary mesh for a union of axis-aligned boxes. Coordinates are inserted
 * into a global rectilinear grid, so no internal faces or T-junctions remain.
 */
export function meshUnionBoxes(boxes) {
  const xs = uniqueSorted(boxes.flatMap((b) => [b.x[0], b.x[1]]));
  const ys = uniqueSorted(boxes.flatMap((b) => [b.y[0], b.y[1]]));
  const zs = uniqueSorted(boxes.flatMap((b) => [b.z[0], b.z[1]]));
  const inside = (x, y, z) => boxes.some((b) => x >= b.x[0] && x <= b.x[1] && y >= b.y[0] && y <= b.y[1] && z >= b.z[0] && z <= b.z[1]);
  const solid = [];
  for (let ix = 0; ix < xs.length - 1; ix++) {
    solid[ix] = [];
    for (let iy = 0; iy < ys.length - 1; iy++) {
      solid[ix][iy] = [];
      for (let iz = 0; iz < zs.length - 1; iz++) {
        solid[ix][iy][iz] = inside((xs[ix] + xs[ix + 1]) / 2, (ys[iy] + ys[iy + 1]) / 2, (zs[iz] + zs[iz + 1]) / 2);
      }
    }
  }

  const mesh = emptyMesh();
  const vertexCache = new Map();
  const v = (x, y, z) => {
    const key = `${x}|${y}|${z}`;
    if (!vertexCache.has(key)) vertexCache.set(key, addVertex(mesh, x, y, z));
    return vertexCache.get(key);
  };
  const orientedQuad = (points, outward) => {
    const ids = points.map((p) => v(...p));
    const n = triangleNormal(mesh.positions[ids[0]], mesh.positions[ids[1]], mesh.positions[ids[2]]);
    const dot = n[0] * outward[0] + n[1] * outward[1] + n[2] * outward[2];
    if (dot >= 0) addQuad(mesh, ids[0], ids[1], ids[2], ids[3]);
    else addQuad(mesh, ids[0], ids[3], ids[2], ids[1]);
  };

  const isSolid = (ix, iy, iz) => Boolean(solid[ix]?.[iy]?.[iz]);
  for (let ix = 0; ix < xs.length - 1; ix++) {
    for (let iy = 0; iy < ys.length - 1; iy++) {
      for (let iz = 0; iz < zs.length - 1; iz++) {
        if (!solid[ix][iy][iz]) continue;
        const x0 = xs[ix], x1 = xs[ix + 1];
        const y0 = ys[iy], y1 = ys[iy + 1];
        const z0 = zs[iz], z1 = zs[iz + 1];
        if (!isSolid(ix - 1, iy, iz)) orientedQuad([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0]);
        if (!isSolid(ix + 1, iy, iz)) orientedQuad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
        if (!isSolid(ix, iy - 1, iz)) orientedQuad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
        if (!isSolid(ix, iy + 1, iz)) orientedQuad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
        if (!isSolid(ix, iy, iz - 1)) orientedQuad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]);
        if (!isSolid(ix, iy, iz + 1)) orientedQuad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
      }
    }
  }
  return normalizeWinding(mesh);
}

function orientTriangleInMesh(mesh, a, b, c, desired) {
  const n = triangleNormal(mesh.positions[a], mesh.positions[b], mesh.positions[c]);
  const dot = n[0] * desired[0] + n[1] * desired[1] + n[2] * desired[2];
  if (dot >= 0) addTriangle(mesh, a, b, c);
  else addTriangle(mesh, a, c, b);
}

function orientQuadInMesh(mesh, a, b, c, d, desired) {
  orientTriangleInMesh(mesh, a, b, c, desired);
  orientTriangleInMesh(mesh, a, c, d, desired);
}

/** Extrude a convex yz polygon across x. Point order may be either winding. */
export function extrudeYZProfile(profile, width, xCenter = 0) {
  const mesh = emptyMesh();
  const left = [];
  const right = [];
  const x0 = xCenter - width / 2;
  const x1 = xCenter + width / 2;
  for (const [y, z] of profile) {
    left.push(addVertex(mesh, x0, y, z));
    right.push(addVertex(mesh, x1, y, z));
  }
  const n = profile.length;
  const cy = profile.reduce((sum, p) => sum + p[0], 0) / n;
  const cz = profile.reduce((sum, p) => sum + p[1], 0) / n;
  for (let i = 1; i < n - 1; i++) orientTriangleInMesh(mesh, left[0], left[i], left[i + 1], [-1, 0, 0]);
  for (let i = 1; i < n - 1; i++) orientTriangleInMesh(mesh, right[0], right[i], right[i + 1], [1, 0, 0]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const midY = (profile[i][0] + profile[j][0]) / 2 - cy;
    const midZ = (profile[i][1] + profile[j][1]) / 2 - cz;
    orientQuadInMesh(mesh, left[i], right[i], right[j], left[j], [0, midY, midZ]);
  }
  return mesh;
}

/** Extrude a convex xy polygon vertically. */
export function extrudeXYProfile(profile, z0, z1) {
  const mesh = emptyMesh();
  const bottom = [];
  const top = [];
  for (const [x, y] of profile) {
    bottom.push(addVertex(mesh, x, y, z0));
    top.push(addVertex(mesh, x, y, z1));
  }
  const n = profile.length;
  const cx = profile.reduce((sum, p) => sum + p[0], 0) / n;
  const cy = profile.reduce((sum, p) => sum + p[1], 0) / n;
  for (let i = 1; i < n - 1; i++) orientTriangleInMesh(mesh, bottom[0], bottom[i], bottom[i + 1], [0, 0, -1]);
  for (let i = 1; i < n - 1; i++) orientTriangleInMesh(mesh, top[0], top[i], top[i + 1], [0, 0, 1]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const midX = (profile[i][0] + profile[j][0]) / 2 - cx;
    const midY = (profile[i][1] + profile[j][1]) / 2 - cy;
    orientQuadInMesh(mesh, bottom[i], bottom[j], top[j], top[i], [midX, midY, 0]);
  }
  return mesh;
}

/** Solid of revolution about x represented by rings of [x,radius], centred at y,z. */
export function meshProfileRollerX(rings, centerY, centerZ, segments = 48) {
  const mesh = emptyMesh();
  const ringIds = [];
  const orientTriangle = (a, b, c, desired) => {
    const n = triangleNormal(mesh.positions[a], mesh.positions[b], mesh.positions[c]);
    const dot = n[0] * desired[0] + n[1] * desired[1] + n[2] * desired[2];
    if (dot >= 0) addTriangle(mesh, a, b, c);
    else addTriangle(mesh, a, c, b);
  };
  const orientQuad = (a, b, c, d, desired) => {
    orientTriangle(a, b, c, desired);
    orientTriangle(a, c, d, desired);
  };
  for (const [x, radius] of rings) {
    const ids = [];
    for (let s = 0; s < segments; s++) {
      const angle = (2 * Math.PI * s) / segments;
      ids.push(addVertex(mesh, x, centerY + radius * Math.cos(angle), centerZ + radius * Math.sin(angle)));
    }
    ringIds.push(ids);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const [x0, radius0] = rings[r];
    const [x1, radius1] = rings[r + 1];
    const annularShoulder = x0 === x1;
    const shoulderNormal = radius1 > radius0 ? [-1, 0, 0] : [1, 0, 0];
    for (let s = 0; s < segments; s++) {
      const t = (s + 1) % segments;
      let desired = shoulderNormal;
      if (!annularShoulder) {
        const midAngle = (2 * Math.PI * (s + 0.5)) / segments;
        desired = [0, Math.cos(midAngle), Math.sin(midAngle)];
      }
      orientQuad(ringIds[r][s], ringIds[r + 1][s], ringIds[r + 1][t], ringIds[r][t], desired);
    }
  }
  const cap = (ring, x, outwardX) => {
    const center = addVertex(mesh, x, centerY, centerZ);
    const desired = [outwardX, 0, 0];
    for (let s = 0; s < segments; s++) orientTriangle(center, ring[(s + 1) % segments], ring[s], desired);
  };
  cap(ringIds[0], rings[0][0], -1);
  cap(ringIds[ringIds.length - 1], rings[rings.length - 1][0], 1);
  return mesh;
}

/** Hollow cylinder along x with a coaxial through-bore, centred at y,z. */
export function meshHollowCylinderX({ width, outerRadius, boreRadius, centerY = 0, centerZ = 0, segments = 48 }) {
  if (!(width > 0) || !(outerRadius > boreRadius) || !(boreRadius > 0)) {
    throw new Error('hollow cylinder requires width > 0 and outerRadius > boreRadius > 0');
  }
  const mesh = emptyMesh();
  const makeRing = (x, radius) => {
    const ids = [];
    for (let s = 0; s < segments; s++) {
      const angle = (2 * Math.PI * s) / segments;
      ids.push(addVertex(mesh, x, centerY + radius * Math.cos(angle), centerZ + radius * Math.sin(angle)));
    }
    return ids;
  };
  const leftOuter = makeRing(-width / 2, outerRadius);
  const rightOuter = makeRing(width / 2, outerRadius);
  const leftInner = makeRing(-width / 2, boreRadius);
  const rightInner = makeRing(width / 2, boreRadius);
  for (let s = 0; s < segments; s++) {
    const t = (s + 1) % segments;
    const midAngle = (2 * Math.PI * (s + 0.5)) / segments;
    const radial = [0, Math.cos(midAngle), Math.sin(midAngle)];
    const inward = [0, -radial[1], -radial[2]];
    orientQuadInMesh(mesh, leftOuter[s], rightOuter[s], rightOuter[t], leftOuter[t], radial);
    orientQuadInMesh(mesh, leftInner[s], leftInner[t], rightInner[t], rightInner[s], inward);
    orientQuadInMesh(mesh, leftOuter[s], leftInner[s], leftInner[t], leftOuter[t], [-1, 0, 0]);
    orientQuadInMesh(mesh, rightOuter[s], rightOuter[t], rightInner[t], rightInner[s], [1, 0, 0]);
  }
  return mesh;
}

function mirrorX(profile) {
  return profile.map(([x, y]) => [-x, y]).reverse();
}

export function createAngleStopBlock(design = DESIGN) {
  const lengths = design.anglesDeg.map((a) => projectionLength(a, design.rollerHeight));
  const half = design.stop.width / 2;
  const lane = design.stop.width / 3;
  const boxes = [
    { x: [-half, half], y: [0, design.stop.baseDepth], z: [0, design.stop.baseThickness] }
  ];
  for (let i = 0; i < 3; i++) {
    boxes.push({
      x: [-half + i * lane, -half + (i + 1) * lane],
      y: [0, lengths[i]],
      z: [design.stop.baseThickness, design.stop.baseThickness + design.stop.riserHeight]
    });
  }
  return {
    mesh: meshUnionBoxes(boxes),
    spec: { projectionLengths: lengths, boxes }
  };
}

export function createCarriageBody(design = DESIGN) {
  const c = design.carriage;
  const boxes = [
    { x: [-c.bedWidth / 2, c.bedWidth / 2], y: [c.bedYMin, c.bedYMax], z: [c.bedZMin, c.bedTopZ] },
    { x: [-44, 44], y: [0, 8], z: [3, c.frontBraceTopZ] },
    // The rear corners stop clear of the roller sweep; a full-width rear
    // cross-brace would pass through the roller at its back edge.
    { x: [-44, -40], y: [52, 58], z: [3, 15] },
    { x: [40, 44], y: [52, 58], z: [3, 15] }
  ];
  for (const side of [-1, 1]) {
    const xr = (inner, outer) => side === 1 ? [inner, outer] : [-outer, -inner];
    // The axle slot passes through the full rail width and remains open at the
    // top, so a standard M6 bolt axle can be lowered in and fastened outside
    // the rails. A continuous bottom web supports the bolt in the modeled pose.
    boxes.push({ x: xr(c.railInnerX, c.railOuterX), y: [4, c.bearingSlotYMin], z: [c.railBottomZ, c.railTopZ] });
    boxes.push({ x: xr(c.railInnerX, c.railOuterX), y: [c.bearingSlotYMax, 56], z: [c.railBottomZ, c.railTopZ] });
    boxes.push({ x: xr(c.railInnerX, c.railOuterX), y: [c.bearingSlotYMin, c.bearingSlotYMax], z: [c.railBottomZ, c.bearingSlotFloorTopZ] });
  }

  // Stepped rectilinear centering ribs approximate a 51 mm-to-12 mm funnel.
  // Because they are axis-aligned boxes, the exact rectilinear union mesher can
  // merge them into the carriage as one watertight shell rather than leaving
  // intersecting auxiliary solids.
  const centeringSteps = [];
  const stepCount = 7;
  for (let i = 0; i < stepCount; i++) {
    const y0 = 8 + i * 4;
    const innerAbs = 25.5 - i * (19.5 / (stepCount - 1));
    centeringSteps.push({ y0, y1: y0 + 4, innerAbs, width: 4 });
    boxes.push({ x: [innerAbs, innerAbs + 4], y: [y0, y0 + 4], z: [c.bedTopZ - 0.1, c.bedTopZ + 2.2] });
    boxes.push({ x: [-innerAbs - 4, -innerAbs], y: [y0, y0 + 4], z: [c.bedTopZ - 0.1, c.bedTopZ + 2.2] });
  }
  return {
    mesh: meshUnionBoxes(boxes),
    spec: { boxes, centeringSteps }
  };
}

export function createWideRoller(design = DESIGN) {
  const r = design.roller;
  return {
    mesh: meshHollowCylinderX({
      width: r.width,
      outerRadius: r.radius,
      boreRadius: r.boreRadius,
      centerY: design.carriage.bearingY,
      centerZ: design.carriage.bearingZ,
      segments: r.segments
    }),
    spec: {
      width: r.width,
      outerRadius: r.radius,
      boreRadius: r.boreRadius,
      boreDiameter: r.boreRadius * 2
    }
  };
}

export function createPrintableRoller(design = DESIGN) {
  const r = design.roller;
  const centered = meshHollowCylinderX({
    width: r.width,
    outerRadius: r.radius,
    boreRadius: r.boreRadius,
    segments: r.segments
  });
  return {
    mesh: rotateMeshY(centered, -Math.PI / 2),
    spec: {
      width: r.width,
      outerRadius: r.radius,
      boreRadius: r.boreRadius,
      boreDiameter: r.boreRadius * 2,
      axis: 'vertical',
      sacrificialCollar: null,
      removalRequiredBeforeAssembly: false
    }
  };
}

export function createAxleHardware(design = DESIGN) {
  const axle = design.hardware.axleBolt;
  const rings = [
    [-axle.shaftLength / 2, axle.radius],
    [axle.shaftLength / 2, axle.radius]
  ];
  return {
    mesh: meshProfileRollerX(rings, design.carriage.bearingY, design.carriage.bearingZ, 48),
    spec: {
      size: axle.size,
      quantity: axle.quantity,
      shaftLength: axle.shaftLength,
      simplifiedRadius: axle.radius,
      headsNutsAndThreadsNotModeled: true
    }
  };
}

export function createClampWedge(design = DESIGN) {
  const w = design.wedge;
  const profile = [
    [w.yMin, w.frontBottomZ],
    [w.yMax, w.rearBottomZ],
    [w.yMax, w.topZ],
    [w.yMin, w.topZ]
  ];
  return {
    mesh: extrudeYZProfile(profile, w.width, 0),
    spec: { profile }
  };
}

export function convexHullYZ(points) {
  const unique = [...new Map(points.map((p) => [`${p[0]}|${p[1]}`, p])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (unique.length <= 2) return unique;
  const cross2 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of unique) {
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-12) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = unique.length - 1; i >= 0; i--) {
    const p = unique[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-12) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function createWedgeTravelSweep(design = DESIGN) {
  const w = design.wedge;
  const baseProfile = createClampWedge(design).spec.profile;
  const points = [];
  for (const [y, z] of baseProfile) {
    for (const dy of [w.travel.yMin, w.travel.yMax]) {
      for (const dz of [w.travel.zMin, w.travel.zMax]) points.push([y + dy, z + dz]);
    }
  }
  const profile = convexHullYZ(points);
  return {
    mesh: extrudeYZProfile(profile, w.width, 0),
    spec: { profile, baseProfile, travel: w.travel }
  };
}

export function translateMesh(mesh, offset) {
  return transformMesh(mesh, ([x, y, z]) => [x + offset[0], y + offset[1], z + offset[2]]);
}

export function createAssemblyParts(design = DESIGN) {
  const parts = createPartSet(design);
  return {
    'honeset_angle_stop_block': {
      mesh: translateMesh(parts.honeset_angle_stop_block.mesh, [0, 70, 0]),
      transform: { translate: [0, 70, 0] }
    },
    'honeset_carriage_body': { mesh: parts.honeset_carriage_body.mesh, transform: { translate: [0, 0, 0] } },
    'honeset_wide_roller': { mesh: parts.honeset_wide_roller.mesh, transform: { translate: [0, 0, 0] } },
    'honeset_clamp_wedge': { mesh: parts.honeset_clamp_wedge.mesh, transform: { translate: [0, 0, 0] } },
    'honeset_m6_axle_hardware': { mesh: createAxleHardware(design).mesh, transform: { translate: [0, 0, 0] } }
  };
}

export function createPartSet(design = DESIGN) {
  const stop = createAngleStopBlock(design);
  const carriage = createCarriageBody(design);
  const roller = createWideRoller(design);
  const wedge = createClampWedge(design);
  return {
    'honeset_angle_stop_block': stop,
    'honeset_carriage_body': carriage,
    'honeset_wide_roller': roller,
    'honeset_clamp_wedge': wedge
  };
}

export function mechanicalMeasurements(design = DESIGN) {
  const lengths = design.anglesDeg.map((angleDeg) => ({ angleDeg, length: projectionLength(angleDeg, design.rollerHeight) }));
  const c = design.carriage;
  const w = design.wedge;
  const centeringExitWidth = 12;
  const wedgeCenteringRibClearance = (centeringExitWidth - w.width) / 2;
  const bearingSlotYRadius = (c.bearingSlotYMax - c.bearingSlotYMin) / 2;
  const axleRadius = design.hardware.axleBolt.radius;
  const wedgeVerticalThicknesses = [
    w.topZ - w.frontBottomZ,
    w.topZ - w.rearBottomZ
  ];
  return {
    projectionLengths: lengths,
    clearances: {
      wedgeCenteringRibClearance,
      wedgeLowestFrontBraceClearance: (w.frontBottomZ + w.travel.zMin) - c.frontBraceTopZ,
      wedgeLowestBedClearance: (w.frontBottomZ + w.travel.zMin) - c.bedTopZ,
      wedgeRearTravelRollerClearance: (c.bearingY - design.roller.radius) - (w.yMax + w.travel.yMax),
      rollerSideClearance: c.railInnerX - design.roller.width / 2,
      rollerBoreAxleRadialClearance: design.roller.boreRadius - axleRadius,
      axleYRadialClearance: bearingSlotYRadius - axleRadius,
      axleBottomClearance: (c.bearingZ - axleRadius) - c.bearingSlotFloorTopZ,
      axleEndProtrusionPerSide: (design.hardware.axleBolt.shaftLength - c.width) / 2
    },
    walls: {
      stopBaseThickness: design.stop.baseThickness,
      carriageBedThickness: c.bedTopZ - c.bedZMin,
      carriageBearingSlotFloorThickness: c.bearingSlotFloorTopZ - c.railBottomZ,
      rollerRadialWall: design.roller.radius - design.roller.boreRadius,
      wedgeMinimumThickness: Math.min(...wedgeVerticalThicknesses),
      centeringRibNominalWidth: 4
    },
    bladeSupport: {
      bedWidth: c.bedWidth,
      centeringEntryWidth: 51,
      centeringExitWidth,
      minWidth: design.blade.minWidth,
      maxWidth: design.blade.maxWidth,
      minThickness: design.blade.minThickness,
      maxThickness: design.blade.maxThickness
    }
  };
}



