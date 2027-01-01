// Made by Farbod Yekta.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as E from '../web/engine.js';
const require = createRequire(import.meta.url);

test('Earth-Mars Hohmann matches the classical patched-conic result', () => {
  const r = E.missionReport('mars');
  assert.ok(Math.abs(r.dvTotal - 5.594) < 0.02);
  assert.ok(Math.abs(r.tofDays - 258.9) < 1);
});

test('LEO to GEO Hohmann', () => {
  const g = E.geoTransfer();
  assert.ok(Math.abs(g.dvTotal - 3.854) < 0.02);
});

test('Lambert quarter-circle recovers near-circular speed', () => {
  const s = E.lambert([7000, 0], [0, 7000], 1450, E.MU_EARTH);
  assert.ok(s);
  const v = Math.hypot(s.v1[0], s.v1[1]);
  assert.ok(Math.abs(v - Math.sqrt(E.MU_EARTH / 7000)) < 0.05);
});

test('rocket equation staging', () => {
  const s = E.rocketEquation([
    { name: 'S1', dryMass: 20000, propellant: 400000, isp: 300 },
    { name: 'S2', dryMass: 4000, propellant: 100000, isp: 450 },
  ], 10000);
  assert.ok(Math.abs(s.dvTotal - 13.322) < 0.01);
});

test('issued license keys verify by SHA-256 and tampering fails', () => {
  const L = require('../web/license-core.js');
  const keys = fs.readFileSync(new URL('../private/keys.txt', import.meta.url), 'utf8').trim().split('\n');
  assert.equal(keys.length, 250);
  assert.equal(new Set(keys).size, 250);
  for (const k of keys) assert.ok(L.validate(k, 'orbital-transfer-mission-planner').ok);
  const bad = keys[0].slice(0, -1) + (keys[0].endsWith('Z') ? 'Y' : 'Z');
  assert.equal(L.validate(bad, 'orbital-transfer-mission-planner').ok, false);
  const bundle = fs.readFileSync(new URL('../web/license-core.js', import.meta.url), 'utf8');
  for (const k of keys) assert.equal(bundle.includes(k), false);
});
