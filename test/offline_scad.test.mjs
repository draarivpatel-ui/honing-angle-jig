import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scad = fs.readFileSync(path.join(root, 'openscad', 'honeset25_30.scad'), 'utf8');
const firstPartySocialUrl = 'https' + '://aariv.xyz/honing-angle-jig/';
const canonicalLink = '<link rel="canonical" href="' + firstPartySocialUrl + '" />';
const socialUrlMarkers = ['property="og:url"', 'property="og:image"', 'name="twitter:image"'];
const htmlWithoutFirstPartySocialUrls = html.split('\n').filter((line) => {
  const firstPartySocialMeta = line.includes('<meta ')
    && socialUrlMarkers.some((marker) => line.includes(marker))
    && line.includes('content="' + firstPartySocialUrl);
  return line.trim() !== canonicalLink && !firstPartySocialMeta;
}).join('\n');

test('calculator is fully offline and has no external runtime assets', () => {
  assert.equal(html.split(canonicalLink).length - 1, 1);
  assert.doesNotMatch(htmlWithoutFirstPartySocialUrls, /https?:\/\//i);
  assert.doesNotMatch(html, /<script[^>]+src\s*=/i);
  assert.doesNotMatch(htmlWithoutFirstPartySocialUrls, /<link[^>]+href\s*=/i);
  assert.doesNotMatch(html, /fetch\s*\(|XMLHttpRequest|import\s*\(/i);
});

test('calculator contains required formula, presets, capacity checks, and diagram', () => {
  assert.match(html, /L = h \/ sin\(θ\)/);
  for (const angle of ['25', '30', '35']) assert.match(html, new RegExp(`data-angle="${angle}"`));
  assert.match(html, /12-50 mm/);
  assert.match(html, /1-6 mm nominal wedge envelope/);
  assert.match(html, /thick>=1&&thick<=6/);
  assert.match(html, /<svg id="diagram"/);
});

test('OpenSCAD source is parametric, self-contained, and uses the exact projection equation', () => {
  assert.match(scad, /function projection_length\(angle_deg\) = roller_height \/ sin\(angle_deg\);/);
  assert.match(scad, /roller_height = 12\.0;/);
  assert.match(scad, /minimum_clearance = 0\.35;/);
  assert.match(scad, /minimum_wall = 2\.4;/);
  assert.match(scad, /blade_min_width = 12;/);
  assert.match(scad, /blade_max_width = 50;/);
  assert.match(scad, /blade_min_thickness = 1;/);
  assert.match(scad, /blade_max_thickness = 6;/);
  assert.match(scad, /roller_bore_radius = 3\.5;/);
  assert.match(scad, /axle_radius = 3;/);
  assert.match(scad, /axle_length = 100;/);
  assert.match(scad, /bearing_radial_clearance = 0\.6;/);
  assert.match(scad, /bearing_bottom_clearance = 0\.5;/);
  assert.match(scad, /front_brace_top_z = 12;/);
  assert.match(scad, /wedge_width = 11;/);
  assert.match(scad, /wedge_vertical_rise = 3;/);
  assert.doesNotMatch(scad, /^\s*(use|include)\s*</m);
});

test('OpenSCAD exposes every printable part selector', () => {
  for (const part of ['stop', 'carriage', 'roller', 'roller_print', 'wedge', 'assembly']) {
    assert.match(scad, new RegExp(`"${part}"`));
  }
});
