import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const listing = fs.readFileSync(path.join(root, 'MAKERWORLD_LISTING.md'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

test('MakerWorld draft requires three real printed photos before upload', () => {
  assert.match(listing, /three real photographs of actual printed parts\/assembly/i);
  assert.match(listing, /Photo 1: real printed full set/);
  assert.match(listing, /Photo 2: real printed carriage/);
  assert.match(listing, /Photo 3: real printed stop block/);
});

test('MakerWorld draft avoids fake print claims, PII, and hardcoded local paths', () => {
  assert.match(listing, /zero fake print claims/i);
  assert.match(listing, /zero personal information/i);
  assert.match(listing, /zero hardcoded local paths/i);
  assert.doesNotMatch(listing, /[A-Za-z]:[\\/]/);
  assert.doesNotMatch(listing, /\/home\/|\/Users\//);
  assert.doesNotMatch(listing, /\b(tested and working|proven results?|perfectly tested)\b/i);
});

test('documentation honestly identifies draft print status', () => {
  assert.match(readme, /No physical print, competition submission, measured clamp force, or measured sharpening result is claimed/);
  assert.match(readme, /draft, not yet print-validated/);
  assert.doesNotMatch(readme, /[A-Za-z]:[\\/]fleet[\\/]/);
});

test('documentation records verification commands and zero-dependency scope', () => {
  assert.match(readme, /node --test/);
  assert.match(readme, /No packages need to be installed/);
  assert.match(readme, /only the Node\.js standard library/);
});

test('documentation states the M6 hardware BOM and fabrication assumptions honestly', () => {
  assert.match(readme, /Required hardware BOM/);
  assert.match(readme, /M6 x 100 mm hex-head bolt/);
  assert.match(readme, /M6 hex nut/);
  assert.match(readme, /M6 flat washers/);
  assert.match(readme, /7 mm diameter/);
  assert.match(readme, /no sacrificial collar, trimming, turning, or other post-print machining/);
  assert.match(readme, /do not positively retain the axle against lifting/);
  assert.match(readme, /known SCAD\/STL parity difference/);
  assert.match(readme, /dist\/stl\/dimensions\.json/);
  assert.match(listing, /Required hardware/);
  assert.match(listing, /Standard M6 axle hardware avoids printed-trunnion machining/);
});

test('documentation does not overclaim the friction wedge or physical validation', () => {
  assert.match(readme, /friction positioning concept/);
  assert.match(readme, /no screw, cam, clamp bar, side guide, positive lock, handle, spring preload, or measured clamp force/i);
  assert.match(readme, /No slip resistance, repeatability, or safe holding capacity is claimed/);
  assert.match(readme, /must be physically prototyped and measured before any publication or real sharpening use/i);
  assert.match(listing, /no clamp force or slip resistance is claimed/i);
  assert.doesNotMatch(`${readme}\n${listing}`, /\b(clamp force measured|measured clamp force of|positively locked clamp|proven clamping)\b/i);
});

test('social preview metadata and RGB PNG card are exact', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const baseUrl = 'https' + '://aariv.xyz/honing-angle-jig/';
  const imageUrl = baseUrl + 'docs/og-preview.png';
  for (const tag of [
    '<meta property="og:title" content="HoneSet 25/30 - Printable Honing Angle Jig">',
    '<meta property="og:description" content="Offline bevel projection calculator and printable honing jig CAD draft with exact angle geometry, assembly clearance audits, and deterministic STL parts.">',
    '<meta property="og:url" content="' + baseUrl + '">',
    '<meta property="og:image" content="' + imageUrl + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:image" content="' + imageUrl + '">'
  ]) {
    assert.ok(html.includes(tag), tag);
  }
  const png = fs.readFileSync(path.join(root, 'docs', 'og-preview.png'));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.equal(png[24], 8);
  assert.equal(png[25], 2);
});

test('documentation states the narrowed wedge, thickness envelope, and geometric audit boundary', () => {
  assert.match(readme, /nominal blade thickness envelope: \*\*1-6 mm\*\*/);
  assert.match(readme, /11 mm wedge would have 0.5 mm clearance per side/);
  assert.match(readme, /not side-guided/);
  assert.match(readme, /3 mm upward for a 6 mm blade/);
  assert.match(readme, /zero rigid-body interference/);
  assert.match(readme, /not a print-fit or clamp-force measurement/);
  assert.match(listing, /not a measured or positively locked clamping system/);
  assert.doesNotMatch(`${readme}\n${listing}`, /[\u2013\u2014]/);
});
