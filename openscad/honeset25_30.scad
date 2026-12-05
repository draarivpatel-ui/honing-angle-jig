// HoneSet 25/30 - low-hardware printable chisel and plane-iron honing jig.
// Units: millimetres. OpenSCAD 2021.01 or newer.
// Select part = "stop", "carriage", "roller", "roller_print", "axle", "wedge", or "assembly".

part = "assembly"; // ["stop", "carriage", "roller", "roller_print", "axle", "wedge", "assembly"]

// Primary calibration parameter: vertical height of the clamped blade reference
// plane above the stone/roller contact plane. Projection L = roller_height / sin(theta).
roller_height = 12.0;
primary_angle = 25.0;
micro_angle = 30.0;
steep_angle = 35.0;

// Print/design rules. Do not reduce these for a 0.4 mm nozzle FDM print.
minimum_clearance = 0.35;
minimum_wall = 2.4;
bed_limit_x = 180;
bed_limit_y = 180;

// Blade capacity.
blade_min_width = 12;
blade_max_width = 50;
blade_min_thickness = 1;
blade_max_thickness = 6;

// Roller, M6 axle, and bearing-slot dimensions.
roller_radius = 10;
roller_width = 60;
roller_bore_radius = 3.5;
axle_radius = 3;
axle_length = 100;
bearing_y = 48;
bearing_z = 10;
bearing_radial_clearance = 0.6;
bearing_bottom_clearance = 0.5;
bearing_slot_y_radius = axle_radius + bearing_radial_clearance;
bearing_slot_floor_z = bearing_z - axle_radius - bearing_bottom_clearance;

// Carriage dimensions.
carriage_width = 88;
rail_inner_x = 31;
rail_outer_x = 44;
rail_bottom_z = 3;
rail_top_z = 24;
bed_width = 60;
bed_top_z = roller_height;
bed_thickness = bed_top_z - rail_bottom_z;
front_brace_top_z = 12;
wedge_width = 11;
wedge_travel_forward = 4;
wedge_travel_rearward = 3;
wedge_vertical_drop = 2;
wedge_vertical_rise = 3;

function projection_length(angle_deg) = roller_height / sin(angle_deg);

module stop_lane(x0, width, length) {
  cube([width, length, 12]);
}

module angle_label(txt, x) {
  translate([x, 34.5, 6])
    linear_extrude(height = 0.6)
      text(txt, size = 5, halign = "center", valign = "center");
}

module angle_stop_block() {
  lane = 26;
  angles = [primary_angle, micro_angle, steep_angle];
  labels = ["25", "30", "35"];
  color("#d8c7a5") union() {
    cube([78, 38, 6]);
    for (i = [0:2])
      translate([-39 + i * lane, 0, 6])
        stop_lane(0, lane, projection_length(angles[i]));
    for (i = [0:2])
      angle_label(labels[i], -26 + i * lane);
  }
}

module centering_rib(side = 1) {
  // Seven overlapping stepped ribs approximate the 51 mm-to-12 mm centering funnel.
  for (i = [0:6]) {
    y0 = 8 + i * 4;
    inner_abs = 25.5 - i * (19.5 / 6);
    translate([side == 1 ? inner_abs : -inner_abs - 4, y0, bed_top_z - 0.1])
      cube([4, 4, 2.3]);
  }
}

module carriage_body() {
  color("#74a7a0") difference() {
    union() {
      // Blade support plate. Its top is the roller_height reference plane.
      translate([-bed_width / 2, 6, bed_top_z - bed_thickness])
        cube([bed_width, 30, bed_thickness]);
      // Front cross-bracing; rear corner blocks stop clear of the roller sweep.
      translate([-44, 0, 3]) cube([88, 8, front_brace_top_z - 3]);
      translate([-44, 52, 3]) cube([4, 6, 12]);
      translate([40, 52, 3]) cube([4, 6, 12]);
      // Tall side cheeks; the narrow central wedge stays clear of the ribs and has no side guide.
      for (side = [-1, 1])
        translate([side == 1 ? rail_inner_x : -rail_outer_x, 4, rail_bottom_z])
          cube([rail_outer_x - rail_inner_x, 52, rail_top_z - rail_bottom_z]);
      centering_rib(1);
      centering_rib(-1);
    }
    // Open-top through slots for a removable standard M6 axle. The slot floor
    // is continuous, but the open top does not positively retain the axle
    // against lifting.
    for (side = [-1, 1])
      translate([
        side == 1 ? rail_inner_x : -rail_outer_x,
        bearing_y - bearing_slot_y_radius,
        bearing_slot_floor_z
      ])
        cube([
          rail_outer_x - rail_inner_x,
          2 * bearing_slot_y_radius,
          rail_top_z - bearing_slot_floor_z + 1
        ]);
  }
}

module wide_roller() {
  color("#5b6770") difference() {
    rotate([0, 90, 0])
      cylinder(h = roller_width, r = roller_radius, center = true, $fn = 96);
    rotate([0, 90, 0])
      cylinder(h = roller_width + 2, r = roller_bore_radius, center = true, $fn = 64);
  }
}

module wide_roller_print() {
  color("#5b6770") difference() {
    cylinder(h = roller_width, r = roller_radius, center = false, $fn = 96);
    translate([0, 0, -1])
      cylinder(h = roller_width + 2, r = roller_bore_radius, center = false, $fn = 64);
  }
}

module axle_hardware() {
  // Simplified visualization only. Bolt head, nut, washers, and threads are not modeled.
  color("#b8b8b8")
    rotate([0, 90, 0])
      cylinder(h = axle_length, r = axle_radius, center = true, $fn = 64);
}

module yz_prism(points_yz, width) {
  n = len(points_yz);
  // The generated STL uses this same convex-profile construction. This module
  // is intentionally simple so the wedge remains fully parametric.
  polyhedron(
    points = [
      for (x = [-width / 2, width / 2])
        for (p = points_yz) [x, p[0], p[1]]
    ],
    faces = [
      [0, 1, 2, 3],
      [7, 6, 5, 4],
      [0, 4, 5, 1],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 4, 0]
    ],
    convexity = 2
  );
}

module clamp_wedge() {
  color("#c57f50")
    yz_prism([[8, 15], [34, 18.2], [34, 21], [8, 21]], wedge_width);
}

module assembled() {
  translate([0, 70, 0]) angle_stop_block();
  carriage_body();
  translate([0, bearing_y, bearing_z]) wide_roller();
  translate([0, bearing_y, bearing_z]) axle_hardware();
  clamp_wedge();
}

if (part == "stop") angle_stop_block();
else if (part == "carriage") carriage_body();
else if (part == "roller") translate([0, bearing_y, bearing_z]) wide_roller();
else if (part == "roller_print") wide_roller_print();
else if (part == "axle") translate([0, bearing_y, bearing_z]) axle_hardware();
else if (part == "wedge") clamp_wedge();
else assembled();

echo("25 deg projection", projection_length(primary_angle));
echo("30 deg projection", projection_length(micro_angle));
echo("35 deg projection", projection_length(steep_angle));
echo("wedge width", wedge_width);
