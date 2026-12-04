# HoneSet 25/30

**HoneSet 25/30** is a zero-hardware printable woodworking sharpening jig concept for chisels and plane irons. It combines:

1. a stepped angle-setting stop block with exact projection stops for **25°**, **30°**, and **35°** bevels; and
2. a wide-roller honing carriage with a converging self-centering blade bed and a sliding wedge clamp for nominal **12–50 mm** blades.

The repository is deliberately local-only and dependency-free. The interactive calculator is a single HTML file; the mesh generator, STL writer, audit script, and tests use only the Node.js standard library.

> **Status:** CAD/geometry draft prepared for iterative printing. No physical print, competition submission, or measured sharpening result is claimed in this repository.

## Design geometry

The projection equation is exact:

```text
L = h / sin(theta)
```

where `h` is the blade reference-plane height above the stone contact plane. At the default `h = 12 mm`:

| Bevel angle | Projection L |
|---:|---:|
| 25° primary bevel | 28.394 mm |
| 30° micro-bevel | 24.000 mm |
| 35° steep bevel | 20.921 mm |

Major FDM constraints encoded in the design and audit:

- minimum sliding/rotating clearance: **0.35 mm**
- minimum structural wall: **2.4 mm**
- maximum footprint for each printed part: **180 x 180 mm**
- blade width capacity: **12–50 mm**
- nominal blade thickness envelope: **up to 6 mm**

## Files

```text
index.html                       Offline interactive projection calculator and diagram
openscad/honeset25_30.scad       Parametric OpenSCAD source
src/geometry.mjs                 Parametric geometry primitives and part definitions
src/generate.mjs                 Binary STL and manifest generator
src/stl.mjs                      Binary STL writer/reader
src/audit.mjs                    Mechanical/manifold/bed-fit audit
tools/local-git.mjs              Fallback loose-object Git initializer used when git is unavailable
test/*.test.mjs                  Deterministic node:test suite
dist/stl/*.stl                   Generated binary STL artifacts
dist/stl/design-manifest.json    Generated dimensions, hashes, and measurements
dist/stl/audit-report.json       Machine-readable audit output
```

Generated STL parts:

- `honeset_angle_stop_block.stl`
- `honeset_carriage_body.stl`
- `honeset_wide_roller.stl`
- `honeset_clamp_wedge.stl`

The generated STLs are normalized to individual build plates rather than left in assembly coordinates. The wedge is inverted so its broad flat face is the build-contact face.

## Generate, audit, and test

Requires Node.js 20 or newer. No packages need to be installed.

```sh
npm run generate
npm run audit
npm test
```

or directly:

```sh
node src/generate.mjs
node src/audit.mjs
node --test
```

A complete verification run is:

```sh
npm run verify
```

## OpenSCAD usage

Open `openscad/honeset25_30.scad` and set the `part` variable:

- `stop`
- `carriage`
- `roller`
- `wedge`
- `assembly`

The default assembly view spaces the stop block behind the carriage for visualization. Export individual parts before slicing. The generated STLs in `dist/stl/` are produced by the deterministic Node mesh generator rather than by OpenSCAD.

## Printing guidance (draft, not yet print-validated)

These are conservative starting points for a 0.4 mm nozzle:

- material: PETG or PLA+; PETG preferred for toughness
- layer height: 0.16–0.20 mm
- perimeters: 4 minimum
- top/bottom layers: 5 minimum
- infill: 35–50% gyroid or cubic
- avoid brittle silk/matte blends for the wedge and bearing features
- print the roller with its axis horizontal or split-orient it as best suited to your slicer; remove all bearing-surface artifacts before assembly
- print one part at a time until fit is confirmed

The bearing and wedge are dimensioned for nominal FDM clearance, but printer calibration differs. Measure the printed trunnion and pocket before use. Lightly scrape or sand only the bearing running surfaces if required; do not alter the stop faces used for angle registration.

## Use concept

1. Open `index.html` locally in any modern browser.
2. Confirm the reference height and required projection length.
3. Register the carriage against the zero face of the stop block.
4. Insert the blade in the converging centering bed and touch its edge to the selected 25°, 30°, or 35° stop.
5. Slide the wedge forward until it clamps the blade.
6. Hone with the roller on a flat abrasive plate or stone.
7. Verify the resulting bevel angle independently before relying on it.

## Safety and scope

This is a woodworking jig CAD draft. Keep fingers clear of the cutting edge, use a stable stone, and inspect printed parts for cracks before each use. Do not use a failed or delaminated printed clamp on a sharp tool.

