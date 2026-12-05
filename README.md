# HoneSet 25/30

**HoneSet 25/30** is a low-hardware printable woodworking sharpening jig concept for chisels and plane irons. It combines:

1. a stepped angle-setting stop block with exact projection stops for **25°**, **30°**, and **35°** bevels; and
2. a wide-roller honing carriage with a converging centering blade bed, a standard **M6 bolt axle**, and a central sliding friction-wedge positioning concept for nominal **12-50 mm** blades.

The repository is deliberately local-only and dependency-free. The interactive calculator is a single HTML file; the mesh generator, STL writer, audit script, and tests use only the Node.js standard library.

> **Status:** CAD/geometry draft prepared for iterative printing. No physical print, competition submission, measured clamp force, or measured sharpening result is claimed in this repository.

## Required hardware BOM

The printed parts are not zero-hardware. One roller axle fastener set is required:

| Quantity | Hardware | Purpose |
|---:|---|---|
| 1 | M6 x 100 mm hex-head bolt | Roller axle |
| 1 | M6 hex nut | Axle end fastening |
| 2 | M6 flat washers | Bearing faces at the carriage rails |

A smooth-shank bolt is preferable where available. A fully threaded bolt is an unvalidated prototype substitute because thread contact in the roller bore and bearing slots has not been measured. The collision audit models only a smooth 6 mm diameter cylinder; it does not model the bolt head, nut, washers, thread form, or tightening torque.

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
- blade width capacity: **12-50 mm**
- nominal blade thickness envelope: **1-6 mm**
- printed roller bore: **7 mm diameter** for a nominal **6 mm** M6 axle
- modeled radial clearance around the axle in each open bearing slot: **0.6 mm** in the side-to-side direction and **0.5 mm** at the supported bottom face

The clamp wedge is intentionally narrow. The tightest centering-rib throat is 12 mm wide, so the 11 mm wedge would have 0.5 mm clearance per side if it entered that throat. In the centered modeled travel it never overlaps a rib in width, and over the narrowest ribs it also rides above the rib tops, so it is not side-guided in this CAD concept. The audit models the full designed wedge envelope: 4 mm forward, 3 mm rearward, 2 mm downward for a 1 mm blade, and 3 mm upward for a 6 mm blade. The front cross-brace is flush with the blade bed and keeps at least 1.0 mm clearance over that envelope.

The mesh audit checks every assembled pair among the carriage, roller, wedge, and simplified M6 axle cylinder for surface intersection and containment, then checks the convex swept wedge envelope against the carriage, roller, and axle. The stop block is omitted because its spaced assembly-view position is visualization-only and real registration contact is not a clearance joint. Passing means zero rigid-body interference and at least 0.35 mm separation in the modeled CAD poses. This is a geometric check only; it is not a print-fit or clamp-force measurement.

## Hardware and clamping assumptions

These limitations are part of the design, not cosmetic caveats:

- The central wedge remains a friction positioning concept. It has no screw, cam, clamp bar, side guide, positive lock, handle, spring preload, or measured clamp force.
- No slip resistance, repeatability, or safe holding capacity is claimed for the wedge. It must be physically prototyped and measured before any publication or real sharpening use.
- The bearing slots are open at the top. They support the axle against downward load in the modeled use pose, but they do not positively retain the axle against lifting, rocking out, or falling out when the carriage is moved.
- The bolt head, nut, washers, and threads are outside the printed-part collision model. Their assembly clearance has not been physically validated.
- Nominal running clearance in the roller bore and axle slots can shift the effective roller center. The resulting bevel angle must be measured physically; no angular accuracy is claimed.
- The 3.5 mm thick printed bearing-slot floor is a minimum-wall CAD pass, not a measured strength or impact-resistance claim.

Do not use the jig if the wedge slips, the axle lifts or rocks, the roller bore is loose, or any printed part cracks or delaminates.

## Files

```text
index.html                       Offline interactive projection calculator and diagram
openscad/honeset25_30.scad       Parametric OpenSCAD source
src/geometry.mjs                 Parametric geometry primitives and part definitions
src/dimensions.mjs               Canonical dimension and hardware-BOM serializer
src/generate.mjs                 Binary STL, dimensions.json, and manifest generator
src/stl.mjs                      Binary STL writer/reader
src/collision.mjs                Triangle pair separation and intersection analysis
src/audit.mjs                    Mechanical/manifold/bed-fit/assembly audit
tools/local-git.mjs              Fallback loose-object Git initializer used when git is unavailable
test/*.test.mjs                  Deterministic node:test suite
dist/stl/*.stl                   Generated binary STL artifacts
dist/stl/dimensions.json         Canonical byte-reproducible dimensions, assumptions, and hardware BOM
dist/stl/design-manifest.json    Generated dimensions, hashes, and measurements
dist/stl/audit-report.json       Machine-readable audit output
```

Generated STL parts:

- `honeset_angle_stop_block.stl`
- `honeset_carriage_body.stl`
- `honeset_wide_roller.stl`
- `honeset_clamp_wedge.stl`

The generated STLs are normalized to individual build plates rather than left in assembly coordinates. The wedge is inverted so its broad flat face is the build-contact face. The carriage blade bed is solid down to the base instead of a suspended ceiling. The roller is a one-piece tube with a 7 mm through-bore; it stands axially upright on its annular end face and needs no sacrificial collar, trimming, turning, or other post-print machining. Every generated part is audited for planar bed contact and zero unsupported overhang area steeper than 45 degrees.

The OpenSCAD stop block includes raised 25/30/35 label geometry for visual reference. The deterministic generated stop STL omits those labels; this is a known SCAD/STL parity difference, not a hidden manufacturing defect.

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

The same generator bytes are expected on every run. `dist/stl/dimensions.json` uses sorted keys, normalized numeric formatting, no timestamps, and a final newline so independent generation can be compared byte for byte.

## OpenSCAD usage

Open `openscad/honeset25_30.scad` and set the `part` variable:

- `stop`
- `carriage`
- `roller`
- `roller_print`
- `axle`
- `wedge`
- `assembly`

The `axle` selector is a simplified visualization of the required M6 hardware, not a printable part. The default assembly view spaces the stop block behind the carriage for visualization. Export individual printed parts before slicing. The generated STLs in `dist/stl/` are produced by the deterministic Node mesh generator rather than by OpenSCAD.

## Printing guidance (draft, not yet print-validated)

These are conservative starting points for a 0.4 mm nozzle:

- material: PETG or PLA+; PETG preferred for toughness
- layer height: 0.16-0.20 mm
- perimeters: 4 minimum
- top/bottom layers: 5 minimum
- infill: 35-50% gyroid or cubic
- avoid brittle silk/matte blends for the wedge, roller bore, and bearing-slot floors
- print the roller axially upright as exported; no sacrificial collar removal is required
- print one part at a time until fit is confirmed

The bearing slots, roller bore, and wedge are dimensioned for nominal FDM clearance, but printer calibration differs. Measure the printed bore, bolt, and slots before use. Lightly scrape or sand only the bearing running surfaces if required; do not alter the stop faces used for angle registration.

## Assembly and use concept

1. Open `index.html` locally in any modern browser.
2. Confirm the reference height and required projection length.
3. Print and inspect the carriage body, roller tube, wedge, and stop block.
4. Lower the M6 bolt into one open bearing slot, pass it through the roller bore, then guide it into the opposite slot.
5. Add the washers and M6 nut outside the rails. Tighten only enough to reduce lateral play without distorting the printed carriage, then confirm that the roller rotates freely.
6. Register the carriage against the zero face of the stop block.
7. Insert the blade in the converging centering bed and touch its edge to the selected 25°, 30°, or 35° stop.
8. Slide the central wedge until it bears on the blade without slipping. Because the wedge is only a friction positioning concept, verify the hold manually and treat any slip as a failed prototype.
9. Hone with the roller on a flat abrasive plate or stone only after physical prototype validation.
10. Verify the resulting bevel angle independently before relying on it.

## Safety and scope

This is a woodworking jig CAD draft. Keep fingers clear of the cutting edge, use a stable stone, and inspect printed parts and hardware before each use. Do not use a failed or delaminated printed clamping or bearing feature on a sharp tool.
