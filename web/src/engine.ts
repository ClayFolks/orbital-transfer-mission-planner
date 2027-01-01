// Made by Farbod Yekta.
// Orbital Transfer & Delta-V Mission Planner - patched-conic astrodynamics engine.
// Pure TypeScript, no DOM.

export const AU = 149597870.7; // km
export const MU_SUN = 1.32712440018e11; // km^3/s^2
export const MU_EARTH = 398600.4418;
export const MU_MOON = 4902.800066;
export const R_EARTH = 6378.137;
export const R_MOON = 1737.4;
export const MOON_SMA = 384400;
export const G0 = 9.80665e-3; // km/s^2
export const DAY = 86400;

export interface Body {
  name: string;
  a: number; // AU
  period: number; // days
  radius: number; // km
  mu: number;
  color: string;
  L0: number; // mean longitude at J2000, deg (approx.)
}

export const BODIES: Record<string, Body> = {
  venus: { name: 'Venus', a: 0.723332, period: 224.701, radius: 6051.8, mu: 324859, color: '#e8c27a', L0: 181.98 },
  earth: { name: 'Earth', a: 1.0, period: 365.256, radius: 6378.137, mu: MU_EARTH, color: '#5aa9ff', L0: 100.46 },
  mars: { name: 'Mars', a: 1.523679, period: 686.980, radius: 3396.2, mu: 42828, color: '#e07a5f', L0: 355.43 },
  jupiter: { name: 'Jupiter', a: 5.2044, period: 4332.59, radius: 71492, mu: 126686534, color: '#d8b48a', L0: 34.35 },
};

export function hohmann(r1: number, r2: number, mu: number) {
  const at = (r1 + r2) / 2;
  const v1 = Math.sqrt(mu / r1);
  const v2 = Math.sqrt(mu / r2);
  const vt1 = Math.sqrt(mu * (2 / r1 - 1 / at));
  const vt2 = Math.sqrt(mu * (2 / r2 - 1 / at));
  const dv1 = Math.abs(vt1 - v1);
  const dv2 = Math.abs(v2 - vt2);
  const tof = Math.PI * Math.sqrt(at ** 3 / mu);
  return { at, v1, v2, vt1, vt2, dv1, dv2, dvTotal: dv1 + dv2, tof };
}

export function biElliptic(r1: number, r2: number, rb: number, mu: number) {
  const a1 = (r1 + rb) / 2;
  const a2 = (rb + r2) / 2;
  const v1 = Math.sqrt(mu / r1);
  const dv1 = Math.abs(Math.sqrt(mu * (2 / r1 - 1 / a1)) - v1);
  const dv2 = Math.abs(Math.sqrt(mu * (2 / rb - 1 / a2)) - Math.sqrt(mu * (2 / rb - 1 / a1)));
  const dv3 = Math.abs(Math.sqrt(mu / r2) - Math.sqrt(mu * (2 / r2 - 1 / a2)));
  const tof = Math.PI * (Math.sqrt(a1 ** 3 / mu) + Math.sqrt(a2 ** 3 / mu));
  return { dv1, dv2, dv3, dvTotal: dv1 + dv2 + dv3, tof };
}

export function planeChange(v: number, diRad: number) {
  return 2 * v * Math.sin(Math.abs(diRad) / 2);
}

export function combinedPlaneChange(v1: number, v2: number, diRad: number) {
  return Math.sqrt(v1 * v1 + v2 * v2 - 2 * v1 * v2 * Math.cos(diRad));
}

/** Phase angle of target relative to departure body at departure for a Hohmann transfer (rad). */
export function hohmannPhaseAngle(r1: number, r2: number, mu: number) {
  const tof = Math.PI * Math.sqrt(((r1 + r2) / 2) ** 3 / mu);
  const n2 = Math.sqrt(mu / r2 ** 3);
  let phase = Math.PI - n2 * tof;
  while (phase > Math.PI) phase -= 2 * Math.PI;
  while (phase < -Math.PI) phase += 2 * Math.PI;
  return phase;
}

export interface Stage { name: string; dryMass: number; propellant: number; isp: number; }

export function rocketEquation(stages: Stage[], payload: number) {
  // burn from top (last stage) ... compute sequentially from first stage
  const rows: { name: string; m0: number; mf: number; dv: number; massRatio: number }[] = [];
  let total = payload + stages.reduce((s, st) => s + st.dryMass + st.propellant, 0);
  let dv = 0;
  let m = total;
  for (const st of stages) {
    const m0 = m;
    const mf = m - st.propellant;
    const d = st.isp * G0 * Math.log(m0 / mf);
    rows.push({ name: st.name, m0, mf, dv: d, massRatio: m0 / mf });
    dv += d;
    m = mf - st.dryMass;
  }
  const liftoff = total;
  return { rows, dvTotal: dv, liftoffMass: liftoff, payloadFraction: payload / liftoff, finalMass: m + payload };
}

// ---------- Lambert (universal variable) ----------
function stumpffC(z: number) {
  if (z > 1e-6) return (1 - Math.cos(Math.sqrt(z))) / z;
  if (z < -1e-6) return (Math.cosh(Math.sqrt(-z)) - 1) / -z;
  return 1 / 2;
}
function stumpffS(z: number) {
  if (z > 1e-6) { const s = Math.sqrt(z); return (s - Math.sin(s)) / s ** 3; }
  if (z < -1e-6) { const s = Math.sqrt(-z); return (Math.sinh(s) - s) / s ** 3; }
  return 1 / 6;
}

export function lambert(r1v: [number, number], r2v: [number, number], tof: number, mu: number, prograde = true) {
  const r1 = Math.hypot(r1v[0], r1v[1]);
  const r2 = Math.hypot(r2v[0], r2v[1]);
  const cross = r1v[0] * r2v[1] - r1v[1] * r2v[0];
  let dtheta = Math.acos(Math.max(-1, Math.min(1, (r1v[0] * r2v[0] + r1v[1] * r2v[1]) / (r1 * r2))));
  if (prograde ? cross < 0 : cross >= 0) dtheta = 2 * Math.PI - dtheta;
  const A = Math.sin(dtheta) * Math.sqrt((r1 * r2) / (1 - Math.cos(dtheta)));
  if (!isFinite(A) || Math.abs(A) < 1e-12) return null;
  const yOf = (z: number) => r1 + r2 + (A * (z * stumpffS(z) - 1)) / Math.sqrt(stumpffC(z));
  // Bisection on z, expanding the bracket until the time-of-flight equation changes sign.
  let lo = -4 * Math.PI;
  while (lo < 4 * Math.PI * Math.PI && !(yOf(lo) > 0)) lo += 0.1;
  let hi = lo + 0.5;
  const f = (z: number) => {
    const y = yOf(z);
    if (!(y >= 0)) return NaN;
    const x = Math.sqrt(y / stumpffC(z));
    return (x ** 3 * stumpffS(z) + A * Math.sqrt(y)) / Math.sqrt(mu) - tof;
  };
  let flo = f(lo);
  let guard = 0;
  while (hi < 4 * Math.PI * Math.PI && guard++ < 400) {
    const fhi = f(hi);
    if (isFinite(flo) && isFinite(fhi) && flo * fhi <= 0) break;
    hi += 0.25;
  }
  if (!(isFinite(flo) && isFinite(f(hi)) && flo * f(hi) <= 0)) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (!isFinite(fm)) { lo = mid; continue; }
    if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; }
  }
  const z = (lo + hi) / 2;
  const y = yOf(z);
  if (!(y >= 0)) return null;
  const ff = 1 - y / r1;
  const g = A * Math.sqrt(y / mu);
  const gdot = 1 - y / r2;
  if (!isFinite(g) || Math.abs(g) < 1e-14) return null;
  const v1: [number, number] = [(r2v[0] - ff * r1v[0]) / g, (r2v[1] - ff * r1v[1]) / g];
  const v2: [number, number] = [(gdot * r2v[0] - r1v[0]) / g, (gdot * r2v[1] - r1v[1]) / g];
  return { v1, v2, dtheta };
}

export function planetPosition(body: Body, daysSinceJ2000: number): [number, number] {
  const L = ((body.L0 + 360 * daysSinceJ2000 / body.period) * Math.PI) / 180;
  return [body.a * Math.cos(L), body.a * Math.sin(L)];
}

export function planetVelocity(body: Body, daysSinceJ2000: number): [number, number] {
  const L = ((body.L0 + 360 * daysSinceJ2000 / body.period) * Math.PI) / 180;
  const v = Math.sqrt(MU_SUN / (body.a * AU)) ; // km/s
  const vAU = v / AU * DAY; // AU/day
  return [-vAU * Math.sin(L), vAU * Math.cos(L)];
}

export interface PorkchopCell { dep: number; tof: number; c3: number; vInfArr: number; }

export function porkchop(from: string, to: string, depStart: number, depDays: number, tofMin: number, tofMax: number, nDep: number, nTof: number) {
  const A = BODIES[from], B = BODIES[to];
  const cells: PorkchopCell[] = [];
  for (let i = 0; i < nDep; i++) {
    const dep = depStart + (depDays * i) / (nDep - 1);
    const r1 = planetPosition(A, dep);
    const vp1 = planetVelocity(A, dep);
    for (let j = 0; j < nTof; j++) {
      const tof = tofMin + ((tofMax - tofMin) * j) / (nTof - 1);
      const r2 = planetPosition(B, dep + tof);
      const vp2 = planetVelocity(B, dep + tof);
      const sol = lambert(r1, r2, tof, MU_SUN / AU ** 3 * DAY * DAY);
      if (!sol) { cells.push({ dep, tof, c3: NaN, vInfArr: NaN }); continue; }
      const vinfD = Math.hypot(sol.v1[0] - vp1[0], sol.v1[1] - vp1[1]) * AU / DAY;
      const vinfA = Math.hypot(sol.v2[0] - vp2[0], sol.v2[1] - vp2[1]) * AU / DAY;
      cells.push({ dep, tof, c3: vinfD * vinfD, vInfArr: vinfA });
    }
  }
  return { cells, nDep, nTof, depStart, depDays, tofMin, tofMax };
}

export interface MissionPreset {
  id: string;
  name: string;
  frame: 'helio' | 'geo';
  from: string;
  to: string;
  pro: boolean;
  note: string;
}

export const MISSIONS: MissionPreset[] = [
  { id: 'mars', name: 'Earth → Mars Hohmann', frame: 'helio', from: 'earth', to: 'mars', pro: false, note: 'Minimum-energy heliocentric Hohmann transfer.' },
  { id: 'venus', name: 'Earth → Venus Transfer', frame: 'helio', from: 'earth', to: 'venus', pro: true, note: 'Inward Hohmann transfer to Venus.' },
  { id: 'geo', name: 'LEO → GEO Transfer', frame: 'geo', from: 'leo', to: 'geo', pro: true, note: 'Two-burn Hohmann from 400 km LEO to geostationary orbit.' },
  { id: 'jupiter', name: 'Earth → Jupiter Gravity-Boosted', frame: 'helio', from: 'earth', to: 'jupiter', pro: true, note: 'Direct Hohmann compared with a Venus gravity assist.' },
  { id: 'lunar', name: 'Lunar Free-Return / TLI', frame: 'geo', from: 'leo', to: 'moon', pro: true, note: 'Trans-lunar injection onto a free-return trajectory.' },
];

export function geoTransfer(leoAlt = 400, geoRadius = 42164) {
  const r1 = R_EARTH + leoAlt;
  return { r1, r2: geoRadius, ...hohmann(r1, geoRadius, MU_EARTH) };
}

export function lunarTLI(leoAlt = 185) {
  const r1 = R_EARTH + leoAlt;
  const ra = MOON_SMA;
  const at = (r1 + ra) / 2;
  const vCirc = Math.sqrt(MU_EARTH / r1);
  const vTli = Math.sqrt(MU_EARTH * (2 / r1 - 1 / at));
  const tof = Math.PI * Math.sqrt(at ** 3 / MU_EARTH);
  const vArr = Math.sqrt(MU_EARTH * (2 / ra - 1 / at));
  return { r1, ra, dv: vTli - vCirc, vTli, vCirc, tof, vArr, c3: vTli * vTli - 2 * MU_EARTH / r1 };
}

/** Gravity assist: turning angle for a flyby periapsis radius. */
export function flybyTurnAngle(vInf: number, rp: number, mu: number) {
  const e = 1 + (rp * vInf * vInf) / mu;
  return 2 * Math.asin(1 / e);
}

export function missionReport(id: string) {
  if (id === 'geo') {
    const g = geoTransfer();
    return { dv1: g.dv1, dv2: g.dv2, dvTotal: g.dvTotal, tofDays: g.tof / DAY, c3: null as number | null, phaseDeg: null as number | null };
  }
  if (id === 'lunar') {
    const l = lunarTLI();
    return { dv1: l.dv, dv2: 0, dvTotal: l.dv, tofDays: l.tof / DAY, c3: l.c3, phaseDeg: null };
  }
  const m = MISSIONS.find((x) => x.id === id)!;
  const r1 = BODIES[m.from].a * AU;
  const r2 = BODIES[m.to].a * AU;
  const h = hohmann(r1, r2, MU_SUN);
  const phase = hohmannPhaseAngle(r1, r2, MU_SUN);
  return { dv1: h.dv1, dv2: h.dv2, dvTotal: h.dvTotal, tofDays: h.tof / DAY, c3: h.dv1 * h.dv1, phaseDeg: (phase * 180) / Math.PI, hohmann: h };
}
