import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DESIGN, createPartSet, createPrintableRoller, mechanicalMeasurements, normalizeMeshToBuildPlate, rotateMeshX, signedVolume } from './geometry.mjs';
import { meshBounds, writeBinarySTL } from './stl.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'dist', 'stl');

export function generateParts(outputDirectory = outDir) {
  fs.mkdirSync(outputDirectory, { recursive: true });
  const parts = createPartSet(DESIGN);
  const manifest = {
    schema: 'honeset25-30-manifest/v1',
    generatedBy: 'pure Node.js parametric mesh generator',
    units: 'mm',
    design: DESIGN,
    measurements: mechanicalMeasurements(DESIGN),
    parts: {}
  };
  const files = {};
  for (const [name, part] of Object.entries(parts)) {
    // STLs are supplied as separate print plates rather than in assembly coordinates.
    // The wedge is inverted so its broad flat face is the build-plate face.
    let orientedMesh = part.mesh;
    if (name === 'honeset_clamp_wedge') orientedMesh = rotateMeshX(part.mesh, Math.PI);
    if (name === 'honeset_wide_roller') orientedMesh = createPrintableRoller(DESIGN).mesh;
    const printableMesh = normalizeMeshToBuildPlate(orientedMesh);
    const stl = writeBinarySTL(printableMesh, name);
    const filename = `${name}.stl`;
    fs.writeFileSync(path.join(outputDirectory, filename), stl);
    const bounds = meshBounds(printableMesh);
    manifest.parts[name] = {
      filename,
      triangles: printableMesh.triangles.length,
      vertices: printableMesh.positions.length,
      positiveVolumeMm3: signedVolume(printableMesh),
      bounds,
      printOrientation: name === 'honeset_wide_roller'
        ? 'axis vertical; full-radius sacrificial collar down; remove collar before assembly'
        : name === 'honeset_clamp_wedge'
          ? 'inverted; broad flat face down'
          : 'as modeled; flat base down',
      sha256: crypto.createHash('sha256').update(stl).digest('hex')
    };
    files[name] = path.join(outputDirectory, filename);
  }
  fs.writeFileSync(path.join(outputDirectory, 'design-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return { manifest, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { manifest } = generateParts();
  const triangles = Object.values(manifest.parts).reduce((sum, p) => sum + p.triangles, 0);
  console.log(`generated ${Object.keys(manifest.parts).length} STL files (${triangles} triangles) in ${outDir}`);
}


