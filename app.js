// Made by Farbod Yekta.
// Orbital Transfer & Delta-V Mission Planner - interactive studio UI.
import { MU_SUN, MU_EARTH, DAY, BODIES, MISSIONS, hohmann, biElliptic, planeChange, combinedPlaneChange, rocketEquation, porkchop, missionReport, R_EARTH, MOON_SMA, } from './engine.js';
const $ = (id) => document.getElementById(id);
const pro = ClayFolksPro.init({ app: 'orbital-transfer-mission-planner', mount: '#pro-slot', freeLabel: 'Free Preview', onChange: () => applyGating() });
const isPro = () => !!pro.isUnlocked();
const state = {
    mission: 'mars',
    playing: true,
    warp: 20,
    zoom: 1,
    t: 0, // days since departure
    calc: 'hohmann',
    stages: [
        { name: 'Stage 1', dryMass: 22000, propellant: 410000, isp: 311 },
        { name: 'Stage 2', dryMass: 4500, propellant: 107000, isp: 348 },
        { name: 'Stage 3', dryMass: 3000, propellant: 28000, isp: 450 },
    ],
    payload: 8000,
};
function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2200);
}
function download(text, name, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function setup(c) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
}
function mission() { return MISSIONS.find((m) => m.id === state.mission); }
function drawOrbit() {
    const c = $('orbit');
    const { ctx, w, h } = setup(c);
    const m = mission();
    const cx = w / 2, cy = h / 2 + 6;
    ctx.fillStyle = '#05080e';
    ctx.fillRect(0, 0, w, h);
    // stars
    ctx.fillStyle = 'rgba(200,220,255,0.35)';
    for (let i = 0; i < 90; i++) {
        const x = (i * 97) % w, y = (i * 53) % h;
        ctx.fillRect(x, y, 1.2, 1.2);
    }
    if (m.frame === 'helio')
        drawHelio(ctx, w, h, cx, cy);
    else
        drawGeo(ctx, w, h, cx, cy);
}
function ellipsePoints(a, e, rot, n = 180) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
        const nu = (i / n) * Math.PI * 2;
        const r = (a * (1 - e * e)) / (1 + e * Math.cos(nu));
        const x = r * Math.cos(nu), y = r * Math.sin(nu);
        pts.push([x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    return pts;
}
function drawHelio(ctx, w, h, cx, cy) {
    const m = mission();
    const target = BODIES[m.to];
    const earth = BODIES.earth;
    const maxA = Math.max(target.a, 1.05) * (m.id === 'jupiter' ? 1.05 : 1.25);
    const scale = (Math.min(w, h) * 0.42 * state.zoom) / maxA;
    const X = (x) => cx + x * scale;
    const Y = (y) => cy - y * scale;
    // sun
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    g.addColorStop(0, '#fff4c2');
    g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd36a';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    const orbits = m.id === 'jupiter' ? ['venus', 'earth', 'mars', 'jupiter'] : ['venus', 'earth', 'mars'];
    for (const key of orbits) {
        const b = BODIES[key];
        ctx.strokeStyle = key === 'earth' ? 'rgba(90,169,255,0.55)' : key === m.to ? 'rgba(224,122,95,0.6)' : 'rgba(160,180,210,0.22)';
        ctx.lineWidth = key === 'earth' || key === m.to ? 1.6 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, b.a * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(180,196,216,0.8)';
        ctx.font = '11px Inter, system-ui, sans-serif';
        const la = { venus: -0.55, earth: -1.05, mars: -1.55, jupiter: -0.35 }[key] ?? -0.9;
        ctx.fillText(b.name, X(b.a * Math.cos(la)) + 5, Y(b.a * Math.sin(la)));
    }
    const r1 = earth.a, r2 = target.a;
    const a = (r1 + r2) / 2;
    const e = Math.abs(r2 - r1) / (r1 + r2);
    // departure at angle such that periapsis/apoapsis aligns. Put departure on +x for outward, apoapsis for inward.
    const depAngle = 0;
    const outward = r2 > r1;
    const rot = outward ? depAngle : depAngle + Math.PI;
    const pts = ellipsePoints(a, e, rot);
    ctx.strokeStyle = '#f1d28a';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
        // only the transfer half: from departure to arrival
        if (i === 0)
            ctx.moveTo(X(x), Y(y));
        else
            ctx.lineTo(X(x), Y(y));
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const rep = missionReport(m.id);
    const tof = rep.tofDays;
    const frac = Math.min(1, state.t / tof);
    // spacecraft position along transfer: eccentric anomaly approximation via mean anomaly
    const n = Math.PI / tof; // half period
    const M = n * Math.min(state.t, tof);
    let Ecc = M;
    for (let i = 0; i < 8; i++)
        Ecc = Ecc - (Ecc - e * Math.sin(Ecc) - M) / (1 - e * Math.cos(Ecc));
    const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(Ecc / 2), Math.sqrt(1 - e) * Math.cos(Ecc / 2));
    const rr = a * (1 - e * Math.cos(Ecc));
    const nuUse = outward ? nu : nu + Math.PI;
    const sx = rr * Math.cos(nuUse), sy = rr * Math.sin(nuUse);
    // planets at time
    const tDays = state.t;
    const depEpoch = 0;
    // place earth at departure angle at t=0
    const earthPos = [Math.cos(depAngle + (2 * Math.PI * tDays) / earth.period) * earth.a, Math.sin(depAngle + (2 * Math.PI * tDays) / earth.period) * earth.a];
    const phase = ((rep.phaseDeg ?? 0) * Math.PI) / 180;
    const targetPos = [Math.cos(depAngle + phase + (2 * Math.PI * tDays) / target.period) * target.a, Math.sin(depAngle + phase + (2 * Math.PI * tDays) / target.period) * target.a];
    const dot = (p, color, rad, label) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(X(p[0]), Y(p[1]), rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d7e2ef';
        ctx.font = '11px Inter, system-ui, sans-serif';
        ctx.fillText(label, X(p[0]) + rad + 3, Y(p[1]) - 3);
    };
    dot(earthPos, earth.color, 6, 'Earth');
    dot(targetPos, target.color, 5, target.name);
    if (m.id === 'jupiter') {
        const v = BODIES.venus;
        const vp = [Math.cos(0.9 + (2 * Math.PI * tDays) / v.period) * v.a, Math.sin(0.9 + (2 * Math.PI * tDays) / v.period) * v.a];
        dot(vp, v.color, 4, 'Venus');
    }
    // spacecraft
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(X(sx), Y(sy), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f1d28a';
    ctx.stroke();
    // burn vectors at departure and arrival
    arrow(ctx, X(r1), Y(0), X(r1), Y(0) - 28, '#7dffb0', 'Δv₁');
    const arrAng = Math.PI;
    const ax = r2 * Math.cos(arrAng), ay = r2 * Math.sin(arrAng);
    arrow(ctx, X(ax), Y(ay), X(ax), Y(ay) + (outward ? 26 : -26), '#7dffb0', 'Δv₂');
    // phase angle indicator
    ctx.strokeStyle = 'rgba(241,210,138,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(X(earthPos[0]), Y(earthPos[1]));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(X(targetPos[0]), Y(targetPos[1]));
    ctx.stroke();
    ctx.fillStyle = '#f1d28a';
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.fillText('Phase ' + (rep.phaseDeg ?? 0).toFixed(1) + '°', 14, 22);
    ctx.fillStyle = '#8b9cb0';
    ctx.fillText(frac >= 1 ? 'Arrival' : 'Cruise ' + (frac * 100).toFixed(0) + '%', 14, 40);
}
function arrow(ctx, x1, y1, x2, y2, color, label) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 8 * Math.cos(ang - 0.4), y2 - 8 * Math.sin(ang - 0.4));
    ctx.lineTo(x2 - 8 * Math.cos(ang + 0.4), y2 - 8 * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fill();
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText(label, x2 + 6, y2);
}
function drawGeo(ctx, w, h, cx, cy) {
    const lunar = state.mission === 'lunar';
    const rOuter = lunar ? MOON_SMA : 42164;
    const scale = (Math.min(w, h) * 0.40 * state.zoom) / rOuter;
    const X = (x) => cx + x * scale;
    const Y = (y) => cy - y * scale;
    ctx.fillStyle = '#3d7ec9';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(8, R_EARTH * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d7e2ef';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText('Earth', cx + 12, cy - 10);
    const rLeo = R_EARTH + (lunar ? 185 : 400);
    ctx.strokeStyle = 'rgba(90,169,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rLeo * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = lunar ? 'rgba(210,210,220,0.55)' : 'rgba(224,122,95,0.7)';
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter * scale, 0, Math.PI * 2);
    ctx.stroke();
    const a = (rLeo + rOuter) / 2;
    const e = (rOuter - rLeo) / (rOuter + rLeo);
    const pts = ellipsePoints(a, e, 0, 200);
    ctx.strokeStyle = '#f1d28a';
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    ctx.stroke();
    ctx.setLineDash([]);
    if (lunar) {
        ctx.fillStyle = '#cfd3da';
        ctx.beginPath();
        ctx.arc(X(-MOON_SMA), Y(0), 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText('Moon', X(-MOON_SMA) - 10, Y(0) - 12);
        ctx.fillStyle = '#8b9cb0';
        ctx.fillText('Free-return figure-eight is shown as the translunar ellipse to lunar distance', 14, h - 16);
    }
    else {
        ctx.fillStyle = '#8b9cb0';
        ctx.fillText('GEO', X(42164) + 4, cy - 6);
    }
    ctx.fillStyle = '#8b9cb0';
    ctx.fillText('LEO', X(rLeo) + 4, cy + 14);
    const rep = missionReport(state.mission);
    const frac = Math.min(1, state.t / Math.max(rep.tofDays, 0.01));
    const M = Math.PI * frac;
    let Ecc = M;
    for (let i = 0; i < 8; i++)
        Ecc = Ecc - (Ecc - e * Math.sin(Ecc) - M) / (1 - e * Math.cos(Ecc));
    const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(Ecc / 2), Math.sqrt(1 - e) * Math.cos(Ecc / 2));
    const rr = a * (1 - e * Math.cos(Ecc));
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(X(rr * Math.cos(nu)), Y(rr * Math.sin(nu)), 4, 0, Math.PI * 2);
    ctx.fill();
    arrow(ctx, X(rLeo), Y(0), X(rLeo), Y(0) - 26, '#7dffb0', lunar ? 'TLI' : 'Δv₁');
    if (!lunar)
        arrow(ctx, X(-42164), Y(0), X(-42164), Y(0) + 24, '#7dffb0', 'Δv₂');
}
let porkCache = null;
let porkTarget = 'mars';
function drawPork() {
    const c = $('pork');
    const { ctx, w, h } = setup(c);
    if (!porkCache || porkTarget !== $('pork-target').value) {
        porkTarget = $('pork-target').value;
        const tofMax = porkTarget === 'jupiter' ? 1400 : porkTarget === 'venus' ? 260 : 420;
        const tofMin = porkTarget === 'jupiter' ? 500 : 80;
        porkCache = porkchop('earth', porkTarget, 8400, 780, tofMin, tofMax, 46, 36);
    }
    const pc = porkCache;
    const pad = { l: 52, r: 16, t: 12, b: 34 };
    const cw = (w - pad.l - pad.r) / pc.nDep;
    const ch = (h - pad.t - pad.b) / pc.nTof;
    const vals = pc.cells.map((c) => c.c3).filter((v) => isFinite(v) && v < 200);
    const vmin = Math.min(...vals), vmax = Math.min(80, Math.max(...vals));
    for (let i = 0; i < pc.nDep; i++) {
        for (let j = 0; j < pc.nTof; j++) {
            const cell = pc.cells[i * pc.nTof + j];
            const x = pad.l + i * cw;
            const y = h - pad.b - (j + 1) * ch;
            if (!isFinite(cell.c3)) {
                ctx.fillStyle = '#0b1018';
            }
            else {
                const t = Math.max(0, Math.min(1, (cell.c3 - vmin) / Math.max(1e-6, vmax - vmin)));
                const r = Math.round(20 + 220 * t);
                const g = Math.round(80 + 120 * (1 - Math.abs(t - 0.35)));
                const b = Math.round(180 - 140 * t);
                ctx.fillStyle = `rgb(${r},${g},${b})`;
            }
            ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
        }
    }
    // iso-C3 contour lines
    const grid = [];
    for (let i = 0; i < pc.nDep; i++) {
        grid.push([]);
        for (let j = 0; j < pc.nTof; j++)
            grid[i].push(pc.cells[i * pc.nTof + j].c3);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (const level of [10, 12, 15, 20, 30, 50]) {
        for (let i = 0; i < pc.nDep - 1; i++)
            for (let j = 0; j < pc.nTof - 1; j++) {
                const v = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
                if (v.some((q) => !isFinite(q)))
                    continue;
                const pts = [];
                const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
                for (let k = 0; k < 4; k++) {
                    const a = v[k], b = v[(k + 1) % 4];
                    if ((a - level) * (b - level) < 0) {
                        const f = (level - a) / (b - a);
                        const ci = corners[k][0] + f * (corners[(k + 1) % 4][0] - corners[k][0]);
                        const cj = corners[k][1] + f * (corners[(k + 1) % 4][1] - corners[k][1]);
                        pts.push([pad.l + (ci + 0.5) * cw, h - pad.b - (cj + 0.5) * ch]);
                    }
                }
                if (pts.length >= 2) {
                    ctx.beginPath();
                    ctx.moveTo(pts[0][0], pts[0][1]);
                    ctx.lineTo(pts[1][0], pts[1][1]);
                    ctx.stroke();
                }
            }
    }
    ctx.fillStyle = '#c9d6e6';
    ctx.font = '10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < pc.nDep; i += 9)
        ctx.fillText(String(Math.round(pc.depStart + (pc.depDays * i) / (pc.nDep - 1))), pad.l + (i + 0.5) * cw, h - pad.b + 13);
    ctx.textAlign = 'right';
    for (let j = 0; j < pc.nTof; j += 7)
        ctx.fillText(String(Math.round(pc.tofMin + ((pc.tofMax - pc.tofMin) * j) / (pc.nTof - 1))), pad.l - 5, h - pad.b - (j + 0.5) * ch + 3);
    ctx.fillStyle = '#8b9cb0';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Departure epoch (days from J2000)', (pad.l + w - pad.r) / 2, h - 8);
    ctx.save();
    ctx.translate(14, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Time of flight (days)', 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
    $('pork-note').textContent = `Minimum finite departure C₃ in this window: ${Math.min(...pc.cells.map((c) => c.c3).filter(isFinite)).toFixed(2)} km²/s². Contours mark constant departure C₃.`;
}
function renderMissions() {
    const box = $('missions');
    box.innerHTML = '';
    for (const m of MISSIONS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = m.name;
        if (m.pro && !isPro())
            b.insertAdjacentHTML('beforeend', ' <span class="cf-lock-pill">PRO</span>');
        if (state.mission === m.id)
            b.classList.add('active');
        b.addEventListener('click', () => {
            if (m.pro && !pro.requirePro(m.name))
                return;
            state.mission = m.id;
            state.t = 0;
            renderMissions();
            updateReadouts();
        });
        box.appendChild(b);
    }
}
function updateReadouts() {
    const m = mission();
    const rep = missionReport(m.id);
    $('mission-title').textContent = m.name;
    $('mission-note').textContent = m.note;
    $('r-dv1').textContent = rep.dv1.toFixed(3) + ' km/s';
    $('r-dv2').textContent = rep.dv2 ? rep.dv2.toFixed(3) + ' km/s' : '—';
    $('r-dvt').textContent = rep.dvTotal.toFixed(3) + ' km/s';
    $('r-tof').textContent = rep.tofDays >= 2 ? rep.tofDays.toFixed(1) + ' d' : (rep.tofDays * 24).toFixed(2) + ' h';
    $('r-c3').textContent = rep.c3 == null ? '—' : rep.c3.toFixed(2) + ' km²/s²';
    $('r-phase').textContent = rep.phaseDeg == null ? '—' : rep.phaseDeg.toFixed(1) + '°';
    $('clock').textContent = 'Mission elapsed ' + state.t.toFixed(1) + ' d';
    updateCalc();
    updateStages();
}
function updateCalc() {
    const r1 = Number($('r1').value);
    const r2 = Number($('r2').value);
    const rb = Number($('rb').value);
    const di = Number($('di').value) * Math.PI / 180;
    const mu = r1 > 1e7 ? MU_SUN : MU_EARTH;
    const out = $('calc-out');
    if (!(r1 > 0 && r2 > 0)) {
        out.innerHTML = '';
        return;
    }
    if (state.calc === 'hohmann') {
        const h = hohmann(r1, r2, mu);
        out.innerHTML = cell('Δv₁', h.dv1) + cell('Δv₂', h.dv2) + cell('Total Δv', h.dvTotal) + cell('TOF', h.tof / DAY, 'd') + cell('Transfer a', h.at, 'km', 0) + cell('Central body', mu === MU_SUN ? 'Sun' : 'Earth', '');
    }
    else if (state.calc === 'bielliptic') {
        const b = biElliptic(r1, r2, Math.max(rb, r1, r2), mu);
        const h = hohmann(r1, r2, mu);
        out.innerHTML = cell('Δv₁', b.dv1) + cell('Δv₂', b.dv2) + cell('Δv₃', b.dv3) + cell('Total Δv', b.dvTotal) + cell('Hohmann Δv', h.dvTotal) + cell('TOF', b.tof / DAY, 'd');
    }
    else {
        const v = Math.sqrt(mu / r1);
        const simple = planeChange(v, di);
        const h = hohmann(r1, r2, mu);
        const comb = combinedPlaneChange(h.vt2, h.v2, di);
        out.innerHTML = cell('Circular speed', v) + cell('Pure plane change', simple) + cell('Combined with arrival', comb) + cell('Δi', di * 180 / Math.PI, 'deg') + cell('Hohmann only', h.dvTotal) + cell('Plane + Hohmann', h.dv1 + comb);
    }
}
function cell(label, v, unit = 'km/s', d = 3) {
    const txt = typeof v === 'number' ? v.toFixed(d) + (unit ? ' ' + unit : '') : v;
    return `<div><span>${label}</span><strong>${txt}</strong></div>`;
}
function renderStages() {
    const tb = $('stages').querySelector('tbody');
    tb.innerHTML = '';
    state.stages.forEach((s, i) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${s.name}</td><td><input data-i="${i}" data-k="dryMass" type="number" value="${s.dryMass}"></td><td><input data-i="${i}" data-k="propellant" type="number" value="${s.propellant}"></td><td><input data-i="${i}" data-k="isp" type="number" value="${s.isp}"></td><td><button type="button" class="btn small" data-del="${i}">×</button></td>`;
        tb.appendChild(tr);
    });
    tb.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
        if (!pro.requirePro('Multi-stage editing')) {
            renderStages();
            return;
        }
        const i = Number(inp.dataset.i);
        const k = inp.dataset.k;
        state.stages[i][k] = Number(inp.value);
        updateStages();
    }));
    tb.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
        if (!pro.requirePro('Multi-stage editing'))
            return;
        if (state.stages.length <= 1)
            return;
        state.stages.splice(Number(b.dataset.del), 1);
        renderStages();
        updateStages();
    }));
}
function updateStages() {
    const res = rocketEquation(state.stages, state.payload);
    $('stage-out').innerHTML = cell('Total Δv', res.dvTotal) + cell('Liftoff mass', res.liftoffMass, 'kg', 0) + cell('Payload fraction', res.payloadFraction * 100, '%', 2);
}
function applyGating() {
    const locked = !isPro();
    document.querySelectorAll('[data-pro]').forEach((el) => {
        el.classList.toggle('pro-locked', locked);
        el.querySelectorAll('.pro-tag').forEach((t) => { t.style.display = locked ? '' : 'none'; });
    });
    const pork = $('pork');
    pork.style.filter = locked ? 'blur(6px)' : '';
    renderMissions();
}
function telemetry() {
    const rep = missionReport(state.mission);
    const st = rocketEquation(state.stages, state.payload);
    return { mission: mission().name, ...rep, staging: st, generated: 'ClayFolks orbital transfer mission planner' };
}
$('play').addEventListener('click', () => { state.playing = !state.playing; $('play').textContent = state.playing ? 'Pause' : 'Play'; });
$('reset').addEventListener('click', () => { state.t = 0; });
$('warp').addEventListener('change', () => { state.warp = Number($('warp').value); });
$('zoom').addEventListener('change', () => { state.zoom = Number($('zoom').value); drawOrbit(); });
$('pork-target').addEventListener('change', () => { if (!pro.requirePro('Porkchop target selection')) {
    $('pork-target').value = 'mars';
    return;
} porkCache = null; drawPork(); });
document.querySelectorAll('[data-calc]').forEach((b) => b.addEventListener('click', () => {
    const kind = b.dataset.calc;
    if (kind !== 'hohmann' && !pro.requirePro(kind === 'bielliptic' ? 'Bi-elliptic calculator' : 'Plane-change calculator'))
        return;
    state.calc = kind;
    document.querySelectorAll('[data-calc]').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    updateCalc();
}));
['r1', 'r2', 'rb', 'di'].forEach((id) => $(id).addEventListener('input', updateCalc));
$('payload').addEventListener('input', () => { state.payload = Number($('payload').value); updateStages(); });
$('add-stage').addEventListener('click', () => {
    if (!pro.requirePro('Adding a rocket stage'))
        return;
    state.stages.push({ name: 'Stage ' + (state.stages.length + 1), dryMass: 1500, propellant: 8000, isp: 320 });
    renderStages();
    updateStages();
});
$('export-json').addEventListener('click', () => { if (!pro.requirePro('JSON telemetry export'))
    return; download(JSON.stringify(telemetry(), null, 2), 'mission-telemetry.json', 'application/json'); });
$('export-csv').addEventListener('click', () => {
    if (!pro.requirePro('CSV telemetry export'))
        return;
    const t = telemetry();
    const rows = ['field,value', `mission,${t.mission}`, `dv1_km_s,${t.dv1}`, `dv2_km_s,${t.dv2}`, `dv_total_km_s,${t.dvTotal}`, `tof_days,${t.tofDays}`, `c3,${t.c3 ?? ''}`, `phase_deg,${t.phaseDeg ?? ''}`, `staging_dv_km_s,${t.staging.dvTotal}`, `payload_fraction,${t.staging.payloadFraction}`];
    download(rows.join('\n') + '\n', 'mission-telemetry.csv', 'text/csv');
});
let last = performance.now();
function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state.playing) {
        const rep = missionReport(state.mission);
        const span = Math.max(rep.tofDays * 1.15, 1);
        state.t += dt * state.warp * (mission().frame === 'geo' ? 0.02 : 1.2);
        if (state.t > span)
            state.t = 0;
        $('clock').textContent = 'Mission elapsed ' + state.t.toFixed(1) + ' d';
    }
    drawOrbit();
    requestAnimationFrame(frame);
}
renderStages();
updateReadouts();
applyGating();
drawPork();
requestAnimationFrame(frame);
window.addEventListener('resize', () => { drawOrbit(); drawPork(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => undefined));
}
