# MakerWorld Listing Draft - HoneSet 25/30

> **Manual-upload gate:** Do **not** publish this draft until it is accompanied by at least **three real photographs of actual printed parts/assembly** taken by the uploader. No render may be represented as a print. This draft makes **zero fake print claims**, contains **zero personal information**, and has **zero hardcoded local paths**. Nothing in this repository registers, uploads, or submits the design automatically.

## Title

HoneSet 25/30 - Zero-Hardware Chisel & Plane-Iron Honing Guide Set

## Short description

A compact printable sharpening jig set for woodworkers: exact 25° / 30° / 35° projection stops plus a self-centering wide-roller honing carriage and central sliding wedge clamp concept for 12-50 mm chisels and plane irons.

## Long description

HoneSet 25/30 is a zero-hardware sharpening workshop jig designed around one simple geometric rule:

**projection length = roller height / sin(bevel angle)**

The stepped stop block gives repeatable blade projection for three common setups:

- 25° primary bevel
- 30° micro-bevel
- 35° steep/utility bevel

The matching honing carriage uses a wide printed roller, converging centering guides, and a printable central sliding wedge. It is intended for chisels and plane irons from 12 mm to 50 mm wide, with a nominal blade-thickness envelope of 1 mm to 6 mm. The wedge is a friction clamp concept, not a measured or positively locked clamping system.

No screws, bearings, springs, magnets, or metal axles are required in the printed design concept.

## Why this jig is useful

- Fast repeat setup without measuring every time
- Dedicated 25/30/35 degree lanes reduce angle confusion
- Wide roller resists rocking compared with a narrow single wheel
- Converging centering bed helps align different blade widths
- Fully printable parts keep the hardware bill at zero
- Compact parts fit within a 180 x 180 mm print bed envelope

## Included files

- Stepped angle-setting stop block STL
- Honing carriage body STL
- Wide roller with integral trunnions STL
- Sliding clamp wedge STL
- Parametric OpenSCAD source
- Offline HTML projection calculator
- Generator, audit, and test sources for users who want to inspect or regenerate the geometry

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

1. Print the carriage body, roller, wedge, and stop block.
2. Remove the roller's full-radius sacrificial print collar from the lower end, exposing the lower trunnion without cutting into its bearing surface.
3. Remove stringing and print artifacts from the roller trunnions and bearing pockets.
4. Press the roller trunnions into the open-top bearing pockets from above.
5. Confirm that the roller rotates freely without rocking.
6. Insert a blade into the converging centering bed.
7. Register the carriage and blade against the selected stop lane.
8. Slide the central wedge until it bears on the blade without slipping. Verify the hold manually; the CAD does not prove clamping force.
9. Verify projection and angle before sharpening.

## Important pre-publication photo checklist

Before manual upload, replace this checklist with real photo captions and images:

- [ ] Photo 1: real printed full set, all four parts visible
- [ ] Photo 2: real printed carriage with roller installed
- [ ] Photo 3: real printed stop block being used to set blade projection
- [ ] Optional photo 4: real wedge clamp holding a real chisel or plane iron
- [ ] Optional photo 5: close view of the printed centering bed and roller

## Honest print-status note for the listing

Suggested wording:

> “This model is provided as a printable CAD design. The photos show my actual printed prototype(s). Print fit can vary with printer calibration and material; please check the roller bearing and wedge fit before use.”

Do not use that wording until the referenced photos truly exist.

## Safety note

Sharp edges can cause serious injury. Clamp and hone only on a stable surface. Inspect printed parts for cracking, delamination, or loose fit before every use. Do not use the jig if the wedge slips or the roller bearing is damaged.

## License/filament/print metadata to choose manually at upload

- License: choose deliberately in the MakerWorld interface; no license is auto-applied by this draft
- Category: Workshop / Tools / Jigs
- Tags: woodworking, sharpening, honing guide, chisel, plane iron, jig, angle guide, workshop
- Contest deadline noted for planning only: January 11, 2027, 23:59 UTC
