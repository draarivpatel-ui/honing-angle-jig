const DEFAULT_EPSILON = 1e-9;

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function lengthSquared(a) {
  return dot(a, a);
}

function length(a) {
  return Math.sqrt(lengthSquared(a));
}

function normalize(a) {
  const len = length(a);
  return len === 0 ? [0, 0, 0] : scale(a, 1 / len);
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function dominantAxis(normal) {
  const abs = normal.map((v) => Math.abs(v));
  if (abs[0] >= abs[1] && abs[0] >= abs[2]) return 0;
  return abs[1] >= abs[2] ? 1 : 2;
}

function project2D(p, droppedAxis) {
  if (droppedAxis === 0) return [p[1], p[2]];
  if (droppedAxis === 1) return [p[0], p[2]];
  return [p[0], p[1]];
}

function orient2D(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointOnSegment2D(p, a, b, epsilon) {
  const loX = Math.min(a[0], b[0]) - epsilon;
  const hiX = Math.max(a[0], b[0]) + epsilon;
  const loY = Math.min(a[1], b[1]) - epsilon;
  const hiY = Math.max(a[1], b[1]) + epsilon;
  return p[0] >= loX && p[0] <= hiX && p[1] >= loY && p[1] <= hiY && Math.abs(orient2D(a, b, p)) <= epsilon;
}

function segmentsIntersect2D(a0, a1, b0, b1, epsilon) {
  const o1 = orient2D(a0, a1, b0);
  const o2 = orient2D(a0, a1, b1);
  const o3 = orient2D(b0, b1, a0);
  const o4 = orient2D(b0, b1, a1);
  if (((o1 > epsilon && o2 < -epsilon) || (o1 < -epsilon && o2 > epsilon)) &&
      ((o3 > epsilon && o4 < -epsilon) || (o3 < -epsilon && o4 > epsilon))) return true;
  return pointOnSegment2D(b0, a0, a1, epsilon) ||
    pointOnSegment2D(b1, a0, a1, epsilon) ||
    pointOnSegment2D(a0, b0, b1, epsilon) ||
    pointOnSegment2D(a1, b0, b1, epsilon);
}

function pointInTriangle2D(p, a, b, c, epsilon) {
  const o1 = orient2D(a, b, p);
  const o2 = orient2D(b, c, p);
  const o3 = orient2D(c, a, p);
  const hasNegative = o1 < -epsilon || o2 < -epsilon || o3 < -epsilon;
  const hasPositive = o1 > epsilon || o2 > epsilon || o3 > epsilon;
  return !(hasNegative && hasPositive);
}

function pointInTriangle3D(p, a, b, c, epsilon) {
  const v0 = sub(c, a);
  const v1 = sub(b, a);
  const v2 = sub(p, a);
  const d00 = dot(v0, v0);
  const d01 = dot(v0, v1);
  const d11 = dot(v1, v1);
  const d20 = dot(v2, v0);
  const d21 = dot(v2, v1);
  const denominator = d00 * d11 - d01 * d01;
  if (Math.abs(denominator) <= epsilon) return false;
  const v = (d11 * d20 - d01 * d21) / denominator;
  const w = (d00 * d21 - d01 * d20) / denominator;
  const u = 1 - v - w;
  return u >= -epsilon && v >= -epsilon && w >= -epsilon && u <= 1 + epsilon && v <= 1 + epsilon && w <= 1 + epsilon;
}

function coplanarSegmentTriangleIntersect(p0, p1, triangle, epsilon) {
  const axis = dominantAxis(triangle.normal);
  const a = project2D(triangle.a, axis);
  const b = project2D(triangle.b, axis);
  const c = project2D(triangle.c, axis);
  const q0 = project2D(p0, axis);
  const q1 = project2D(p1, axis);
  for (const [v0, v1] of [[a, b], [b, c], [c, a]]) {
    if (segmentsIntersect2D(q0, q1, v0, v1, epsilon)) return true;
  }
  return pointInTriangle2D(q0, a, b, c, epsilon) || pointInTriangle2D(q1, a, b, c, epsilon);
}

function segmentTriangleIntersect(p0, p1, triangle, epsilon) {
  const direction = sub(p1, p0);
  const edge1 = sub(triangle.b, triangle.a);
  const edge2 = sub(triangle.c, triangle.a);
  const pvec = cross(direction, edge2);
  const determinant = dot(edge1, pvec);
  if (Math.abs(determinant) <= epsilon) {
    const unitNormal = normalize(triangle.normal);
    if (lengthSquared(unitNormal) === 0) return false;
    if (Math.abs(dot(sub(p0, triangle.a), unitNormal)) > 1e-8) return false;
    return coplanarSegmentTriangleIntersect(p0, p1, triangle, epsilon);
  }
  const inverse = 1 / determinant;
  const tvec = sub(p0, triangle.a);
  const u = dot(tvec, pvec) * inverse;
  if (u < -epsilon || u > 1 + epsilon) return false;
  const qvec = cross(tvec, edge1);
  const v = dot(direction, qvec) * inverse;
  if (v < -epsilon || u + v > 1 + epsilon) return false;
  const t = dot(edge2, qvec) * inverse;
  return t >= -epsilon && t <= 1 + epsilon;
}

function trianglePlanesCoplanar(first, second, epsilon) {
  const n1 = normalize(first.normal);
  const n2 = normalize(second.normal);
  if (length(cross(n1, n2)) > 1e-8) return false;
  return Math.abs(dot(n1, sub(second.a, first.a))) <= epsilon;
}

function coplanarTrianglesIntersect(first, second, epsilon) {
  const axis = dominantAxis(first.normal);
  const a = project2D(first.a, axis);
  const b = project2D(first.b, axis);
  const c = project2D(first.c, axis);
  const d = project2D(second.a, axis);
  const e = project2D(second.b, axis);
  const f = project2D(second.c, axis);
  for (const [a0, a1] of [[a, b], [b, c], [c, a]]) {
    for (const [b0, b1] of [[d, e], [e, f], [f, d]]) {
      if (segmentsIntersect2D(a0, a1, b0, b1, epsilon)) return true;
    }
  }
  return pointInTriangle2D(a, d, e, f, epsilon) || pointInTriangle2D(d, a, b, c, epsilon);
}

export function trianglesIntersect(first, second, epsilon = DEFAULT_EPSILON) {
  if (trianglePlanesCoplanar(first, second, epsilon)) return coplanarTrianglesIntersect(first, second, epsilon);
  for (const [p0, p1] of first.edges) {
    if (segmentTriangleIntersect(p0, p1, second, epsilon)) return true;
  }
  for (const [p0, p1] of second.edges) {
    if (segmentTriangleIntersect(p0, p1, first, epsilon)) return true;
  }
  return false;
}

function pointSegmentDistanceSquared(p, a, b) {
  const ab = sub(b, a);
  const denominator = lengthSquared(ab);
  if (denominator === 0) return lengthSquared(sub(p, a));
  const t = clamp01(dot(sub(p, a), ab) / denominator);
  const closest = add(a, scale(ab, t));
  return lengthSquared(sub(p, closest));
}

export function pointTriangleDistanceSquared(p, triangle) {
  const normalSquared = lengthSquared(triangle.normal);
  if (normalSquared === 0) {
    return Math.min(...triangle.edges.map(([a, b]) => pointSegmentDistanceSquared(p, a, b)));
  }
  const planeDistance = dot(sub(p, triangle.a), triangle.normal) / normalSquared;
  const projected = sub(p, scale(triangle.normal, planeDistance));
  if (pointInTriangle3D(projected, triangle.a, triangle.b, triangle.c, 1e-10)) {
    const perpendicular = dot(sub(p, triangle.a), normalize(triangle.normal));
    return perpendicular * perpendicular;
  }
  return Math.min(...triangle.edges.map(([a, b]) => pointSegmentDistanceSquared(p, a, b)));
}

function segmentSegmentDistanceSquared(p1, q1, p2, q2) {
  const d1 = sub(q1, p1);
  const d2 = sub(q2, p2);
  const r = sub(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  if (a <= DEFAULT_EPSILON && e <= DEFAULT_EPSILON) return lengthSquared(r);
  if (a <= DEFAULT_EPSILON) {
    const t = clamp01(f / e);
    return lengthSquared(sub(p1, add(p2, scale(d2, t))));
  }
  const c = dot(d1, r);
  if (e <= DEFAULT_EPSILON) {
    const s = clamp01(-c / a);
    return lengthSquared(sub(add(p1, scale(d1, s)), p2));
  }
  const b = dot(d1, d2);
  const denominator = a * e - b * b;
  let s = denominator > DEFAULT_EPSILON ? clamp01((b * f - c * e) / denominator) : 0;
  let t = (b * s + f) / e;
  if (t < 0) {
    t = 0;
    s = clamp01(-c / a);
  } else if (t > 1) {
    t = 1;
    s = clamp01((b - c) / a);
  }
  const closest1 = add(p1, scale(d1, s));
  const closest2 = add(p2, scale(d2, t));
  return lengthSquared(sub(closest1, closest2));
}

export function triangleDistanceSquared(first, second) {
  let best = Infinity;
  for (const p of [first.a, first.b, first.c]) best = Math.min(best, pointTriangleDistanceSquared(p, second));
  for (const p of [second.a, second.b, second.c]) best = Math.min(best, pointTriangleDistanceSquared(p, first));
  for (const edge1 of first.edges) {
    for (const edge2 of second.edges) {
      best = Math.min(best, segmentSegmentDistanceSquared(edge1[0], edge1[1], edge2[0], edge2[1]));
    }
  }
  return best;
}

function boundsForTriangle(a, b, c) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of [a, b, c]) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  }
  return { min, max };
}

function aabbDistanceSquared(first, second) {
  let total = 0;
  for (let i = 0; i < 3; i++) {
    let gap = 0;
    if (first.max[i] < second.min[i]) gap = second.min[i] - first.max[i];
    else if (second.max[i] < first.min[i]) gap = first.min[i] - second.max[i];
    total += gap * gap;
  }
  return total;
}

export function prepareMesh(mesh) {
  const triangles = mesh.triangles.map(([ia, ib, ic], index) => {
    const a = mesh.positions[ia];
    const b = mesh.positions[ib];
    const c = mesh.positions[ic];
    const normal = cross(sub(b, a), sub(c, a));
    return {
      index,
      a,
      b,
      c,
      normal,
      edges: [[a, b], [b, c], [c, a]],
      bounds: boundsForTriangle(a, b, c)
    };
  });
  return { mesh, triangles };
}

function rayTriangleIntersection(origin, direction, triangle, epsilon) {
  const edge1 = sub(triangle.b, triangle.a);
  const edge2 = sub(triangle.c, triangle.a);
  const pvec = cross(direction, edge2);
  const determinant = dot(edge1, pvec);
  if (Math.abs(determinant) <= epsilon) return null;
  const inverse = 1 / determinant;
  const tvec = sub(origin, triangle.a);
  const u = dot(tvec, pvec) * inverse;
  if (u < -epsilon || u > 1 + epsilon) return null;
  const qvec = cross(tvec, edge1);
  const v = dot(direction, qvec) * inverse;
  if (v < -epsilon || u + v > 1 + epsilon) return null;
  const t = dot(edge2, qvec) * inverse;
  return t > epsilon ? t : null;
}

export function pointInsideMesh(point, prepared, epsilon = DEFAULT_EPSILON) {
  const direction = normalize([1, 0.371921, 0.223153]);
  const hits = [];
  for (const triangle of prepared.triangles) {
    const t = rayTriangleIntersection(point, direction, triangle, epsilon);
    if (t !== null) hits.push(t);
  }
  hits.sort((a, b) => a - b);
  const unique = [];
  for (const t of hits) {
    if (unique.length === 0 || Math.abs(t - unique[unique.length - 1]) > 1e-7) unique.push(t);
  }
  return unique.length % 2 === 1;
}

export function analyzePreparedPair(first, second, options = {}) {
  const epsilon = options.epsilon ?? DEFAULT_EPSILON;
  let minDistanceSquared = Infinity;
  let closestPair = null;
  let evaluatedPairs = 0;
  let broadphaseSkipped = 0;
  for (const a of first.triangles) {
    for (const b of second.triangles) {
      const lowerBound = aabbDistanceSquared(a.bounds, b.bounds);
      if (lowerBound > 0 && lowerBound >= minDistanceSquared) {
        broadphaseSkipped++;
        continue;
      }
      evaluatedPairs++;
      if (trianglesIntersect(a, b, epsilon)) {
        return {
          interferes: true,
          reason: 'surface-intersection',
          witness: { firstTriangle: a.index, secondTriangle: b.index },
          minDistance: 0,
          minDistanceSquared: 0,
          evaluatedPairs,
          broadphaseSkipped,
          complete: false
        };
      }
      const distanceSquared = triangleDistanceSquared(a, b);
      if (distanceSquared < minDistanceSquared) {
        minDistanceSquared = distanceSquared;
        closestPair = { firstTriangle: a.index, secondTriangle: b.index };
      }
    }
  }

  const firstInside = pointInsideMesh(first.mesh.positions[0], second, epsilon);
  const secondInside = pointInsideMesh(second.mesh.positions[0], first, epsilon);
  if (firstInside || secondInside) {
    return {
      interferes: true,
      reason: firstInside ? 'first-inside-second' : 'second-inside-first',
      witness: null,
      minDistance: Math.sqrt(minDistanceSquared),
      minDistanceSquared,
      evaluatedPairs,
      broadphaseSkipped,
      complete: true
    };
  }
  return {
    interferes: false,
    reason: 'disjoint',
    witness: closestPair,
    minDistance: Math.sqrt(minDistanceSquared),
    minDistanceSquared,
    evaluatedPairs,
    broadphaseSkipped,
    complete: true
  };
}

// Both inputs must be single closed shells. Containment is sampled at one
// vertex per mesh, which is exact for the single-shell parts audited here.
export function analyzeMeshPair(firstMesh, secondMesh, options = {}) {
  return analyzePreparedPair(prepareMesh(firstMesh), prepareMesh(secondMesh), options);
}
