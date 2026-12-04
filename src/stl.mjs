import { triangleNormal } from './geometry.mjs';

export function meshBounds(mesh) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of mesh.positions) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  }
  return { min, max, size: max.map((v, i) => v - min[i]) };
}

export function writeBinarySTL(mesh, solidName = 'honeset') {
  const triangleCount = mesh.triangles.length;
  const buffer = Buffer.alloc(84 + triangleCount * 50);
  const header = `HoneSet 25/30 ${solidName} binary STL`;
  buffer.write(header.slice(0, 80), 0, 'ascii');
  buffer.writeUInt32LE(triangleCount, 80);
  let offset = 84;
  for (const [ia, ib, ic] of mesh.triangles) {
    const a = mesh.positions[ia];
    const b = mesh.positions[ib];
    const c = mesh.positions[ic];
    const n = triangleNormal(a, b, c);
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    for (const value of [n[0] / len, n[1] / len, n[2] / len, ...a, ...b, ...c]) {
      buffer.writeFloatLE(value, offset);
      offset += 4;
    }
    buffer.writeUInt16LE(0, offset);
    offset += 2;
  }
  return buffer;
}

export function parseBinarySTL(buffer) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('parseBinarySTL expects a Buffer');
  if (buffer.length < 84) throw new Error('binary STL is shorter than the 84 byte header');
  const triangleCount = buffer.readUInt32LE(80);
  const expectedLength = 84 + triangleCount * 50;
  if (buffer.length !== expectedLength) throw new Error(`binary STL length mismatch: expected ${expectedLength}, got ${buffer.length}`);
  const triangles = [];
  let offset = 84;
  for (let i = 0; i < triangleCount; i++) {
    const values = [];
    for (let j = 0; j < 12; j++) {
      values.push(buffer.readFloatLE(offset));
      offset += 4;
    }
    const attribute = buffer.readUInt16LE(offset);
    offset += 2;
    triangles.push({
      normal: values.slice(0, 3),
      vertices: [values.slice(3, 6), values.slice(6, 9), values.slice(9, 12)],
      attribute
    });
  }
  return { triangleCount, triangles };
}

export function triangleMeshFromParsed(parsed) {
  const positions = [];
  const triangles = [];
  const cache = new Map();
  const key = (p) => p.map((v) => v.toFixed(6)).join(',');
  for (const tri of parsed.triangles) {
    const ids = [];
    for (const p of tri.vertices) {
      const k = key(p);
      if (!cache.has(k)) {
        cache.set(k, positions.length);
        positions.push([...p]);
      }
      ids.push(cache.get(k));
    }
    triangles.push(ids);
  }
  return { positions, triangles };
}
