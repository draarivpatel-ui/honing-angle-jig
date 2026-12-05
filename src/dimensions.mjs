import { DESIGN, mechanicalMeasurements } from './geometry.mjs';

export function canonicalize(value) {
  if (Array.isArray(value)) return value.map((item) => canonicalize(item));
  if (typeof value === 'number') return Number(value.toFixed(9));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalize(value[key])])
    );
  }
  return value;
}

export function canonicalJson(value) {
  return `${JSON.stringify(canonicalize(value), null, 2)}\n`;
}

export function createDimensionData(design = DESIGN) {
  const c = design.carriage;
  const r = design.roller;
  const w = design.wedge;
  const axle = design.hardware.axleBolt;
  return {
    schema: 'honeset25-30-dimensions/v1',
    units: 'mm',
    source: 'src/geometry.mjs DESIGN object',
    design: {
      name: design.name,
      rollerHeight: design.rollerHeight,
      anglesDeg: [...design.anglesDeg]
    },
    blade: { ...design.blade },
    printableParts: {
      honeset_angle_stop_block: {
        width: design.stop.width,
        baseDepth: design.stop.baseDepth,
        baseThickness: design.stop.baseThickness,
        riserHeight: design.stop.riserHeight,
        laneWidth: design.stop.laneWidth,
        generatedStlOmitsRaisedLabels: true
      },
      honeset_carriage_body: {
        width: c.width,
        depth: c.depth,
        railInnerX: c.railInnerX,
        railOuterX: c.railOuterX,
        railBottomZ: c.railBottomZ,
        railTopZ: c.railTopZ,
        bedWidth: c.bedWidth,
        bedYMin: c.bedYMin,
        bedYMax: c.bedYMax,
        bedZMin: c.bedZMin,
        bedTopZ: c.bedTopZ,
        bearingY: c.bearingY,
        bearingZ: c.bearingZ,
        bearingSlotYMin: c.bearingSlotYMin,
        bearingSlotYMax: c.bearingSlotYMax,
        bearingSlotFloorTopZ: c.bearingSlotFloorTopZ,
        frontBraceTopZ: c.frontBraceTopZ
      },
      honeset_wide_roller: {
        width: r.width,
        outerRadius: r.radius,
        outerDiameter: r.radius * 2,
        boreRadius: r.boreRadius,
        boreDiameter: r.boreRadius * 2,
        segments: r.segments,
        printAxis: 'vertical',
        sacrificialCollarRequired: false
      },
      honeset_clamp_wedge: {
        width: w.width,
        yMin: w.yMin,
        yMax: w.yMax,
        frontBottomZ: w.frontBottomZ,
        rearBottomZ: w.rearBottomZ,
        topZ: w.topZ,
        travel: { ...w.travel }
      }
    },
    hardwareBom: [
      {
        quantity: axle.quantity,
        part: `${axle.size} hex-head bolt`,
        purpose: 'roller axle',
        nominalDiameter: axle.nominalDiameter,
        shaftLength: axle.shaftLength
      },
      {
        quantity: design.hardware.hexNut.quantity,
        part: `${design.hardware.hexNut.size} hex nut`,
        purpose: 'axle end fastening'
      },
      {
        quantity: design.hardware.flatWasher.quantity,
        part: `${design.hardware.flatWasher.size} flat washer`,
        purpose: 'rail face bearing washers',
        nominalThickness: design.hardware.flatWasher.nominalThickness
      }
    ],
    assumptions: {
      axleHardware: 'The collision model simplifies the M6 axle as a smooth 6 mm diameter cylinder. Bolt head, nut, washers, and thread form are not modeled.',
      bearingSlots: 'The axle slots are open at the top and do not positively retain the axle against lifting. Downward honing pressure is assumed in the modeled use pose.',
      angleAccuracy: 'Nominal running clearance in the roller bore and axle slots can shift the effective roller center. The resulting bevel angle must be measured physically; no angular accuracy is claimed.',
      wedgeClamp: 'The central wedge is a friction positioning concept only. No clamp force, slip resistance, repeatability, or safe holding capacity is claimed.'
    },
    measurements: mechanicalMeasurements(design)
  };
}
