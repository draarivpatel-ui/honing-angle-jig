# MakerWorld Listing Draft - HoneSet 25/30

> **Manual-upload gate:** Do **not** publish this draft until it is accompanied by at least **three real photographs of actual printed parts/assembly** taken by the uploader. No render may be represented as a print. This draft makes **zero fake print claims**, contains **zero personal information**, and has **zero hardcoded local paths**. Nothing in this repository registers, uploads, or submits the design automatically.

## Title

HoneSet 25/30 - Low-Hardware Chisel & Plane-Iron Honing Guide Set

## Short description

A compact printable sharpening jig set for woodworkers: exact 25° / 30° / 35° projection stops plus a self-centering wide-roller honing carriage, a standard M6 bolt axle, and a central sliding friction-wedge positioning concept for 12-50 mm chisels and plane irons.

## Long description

HoneSet 25/30 is a low-hardware sharpening workshop jig designed around one simple geometric rule:

**projection length = roller height / sin(bevel angle)**

The stepped stop block gives repeatable blade projection for three common setups:

- 25° primary bevel
- 30° micro-bevel
- 35° steep/utility bevel

The matching honing carriage uses a wide printed roller tube, converging centering guides, a standard M6 bolt axle, and a printable central sliding wedge. It is intended for chisels and plane irons from 12 mm to 50 mm wide, with a nominal blade-thickness envelope of 1 mm to 6 mm. The wedge is a friction positioning concept, not a measured or positively locked clamping system.

The roller has a 7 mm printed through-bore for the M6 axle. It prints upright on its annular end face with no sacrificial collar and no post-print machining step.

## Required hardware

- 1 x M6 x 100 mm hex-head bolt
- 1 x M6 hex nut
- 2 x M6 flat washers

A smooth-shank bolt is preferable where available. A fully threaded bolt is an unvalidated prototype substitute. The CAD collision model simplifies the axle as a smooth 6 mm cylinder and does not model threads, head, nut, washers, tightening torque, or axle retention against lifting.

## Why this jig is useful

- Fast repeat setup without measuring every time
- Dedicated 25/30/35 degree lanes reduce angle confusion
- Wide roller resists rocking compared with a narrow single wheel
- Converging centering bed helps align different blade widths
- Standard M6 axle hardware avoids printed-trunnion machining
- Compact parts fit within a 180 x 180 mm print bed envelope

## Included files

- Stepped angle-setting stop block STL
- Honing carriage body STL
- Wide roller tube with 7 mm through-bore STL
- Sliding clamp wedge STL
- Canonical dimensions and hardware BOM JSON
- Parametric OpenSCAD source
- Offline HTML projection calculator
- Generator, audit, and test sources for users who want to inspect or regenerate the geometry

The OpenSCAD stop block includes raised 25/30/35 labels for visual reference. The deterministic generated stop STL omits those labels; this is a known SCAD/STL parity difference.

## Print settings, suggested starting point

These are draft settings for evaluation prints, not validated production settings:

- 0.4 mm nozzle
- 0.16-0.20 mm layer height
- 4 or more perimeters
- 5 or more top and bottom layers
- 35-50% infill
- PETG preferred; rigid PLA+ is a reasonable prototype alternative
- Use a dimensionally calibrated printer and dry filament

## Assembly concept

1. Print the carriage body, roller tube, wedge, and stop block.
2. Remove stringing and print artifacts from the roller bore and open bearing slots.
3. Lower the M6 bolt into one bearing slot, pass it through the roller bore, and guide it into the opposite slot.
4. Add the washers and M6 nut outside the rails. Tighten only enough to reduce lateral play without distorting the printed carriage.
5. Confirm that the roller rotates freely without rocking. Check whether the axle lifts during handling; if it does, treat the prototype as failed.
6. Insert a blade into the converging centering bed.
7. Register the carriage and blade against the selected stop lane.
8. Slide the central wedge until it bears on the blade without slipping. Verify the hold manually; no clamp force or slip resistance is claimed.
9. Verify projection and angle before sharpening.

The open bearing slots do not positively retain the axle against upward lift. The wedge has no screw, cam, positive lock, side guide, or measured preload. Treat both as unvalidated prototype features until measured physical evidence exists.

## Important pre-publication photo checklist

Before manual upload, replace this checklist with real photo captions and images:

- [ ] Photo 1: real printed full set, all four parts visible
- [ ] Photo 2: real printed carriage with roller installed
- [ ] Photo 3: real printed stop block being used to set blade projection
- [ ] Optional photo 4: real wedge positioning a real chisel or plane iron
- [ ] Optional photo 5: close view of the printed centering bed, roller bore, and M6 axle

## Honest print-status note for the listing

Suggested wording:

> “This model is provided as a printable CAD design. The photos show my actual printed prototype(s). Print fit can vary with printer calibration and material; please check the roller bore, M6 axle fit, bearing slots, and wedge behavior before use.”

Do not use that wording until the referenced photos truly exist.

## Safety note

Sharp edges can cause serious injury. Clamp and hone only on a stable surface. Inspect printed parts for cracking, delamination, or loose fit before every use. Do not use the jig if the wedge slips, the roller bore is loose, or the axle can lift or rock in its slots.

## License/filament/print metadata to choose manually at upload

- License: choose deliberately in the MakerWorld interface; no license is auto-applied by this draft
- Category: Workshop / Tools / Jigs
- Tags: woodworking, sharpening, honing guide, chisel, plane iron, jig, angle guide, workshop
- Contest deadline noted for planning only: January 11, 2027, 23:59 UTC
