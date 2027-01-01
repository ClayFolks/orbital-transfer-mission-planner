// Made by Farbod Yekta.
//! Patched-conic orbital transfer and rocket staging solvers.

pub const MU_SUN: f64 = 1.32712440018e11;
pub const MU_EARTH: f64 = 398600.4418;
pub const G0: f64 = 9.80665e-3;
pub const DAY: f64 = 86400.0;

#[derive(Debug, Clone, Copy)]
pub struct Hohmann {
    pub dv1: f64,
    pub dv2: f64,
    pub dv_total: f64,
    pub tof_s: f64,
    pub a_transfer: f64,
}

pub fn hohmann(r1: f64, r2: f64, mu: f64) -> Hohmann {
    let at = (r1 + r2) / 2.0;
    let dv1 = ((mu * (2.0 / r1 - 1.0 / at)).sqrt() - (mu / r1).sqrt()).abs();
    let dv2 = ((mu / r2).sqrt() - (mu * (2.0 / r2 - 1.0 / at)).sqrt()).abs();
    let tof_s = std::f64::consts::PI * (at.powi(3) / mu).sqrt();
    Hohmann { dv1, dv2, dv_total: dv1 + dv2, tof_s, a_transfer: at }
}

pub fn bi_elliptic(r1: f64, r2: f64, rb: f64, mu: f64) -> (f64, f64, f64, f64) {
    let a1 = (r1 + rb) / 2.0;
    let a2 = (rb + r2) / 2.0;
    let dv1 = ((mu * (2.0 / r1 - 1.0 / a1)).sqrt() - (mu / r1).sqrt()).abs();
    let dv2 = ((mu * (2.0 / rb - 1.0 / a2)).sqrt() - (mu * (2.0 / rb - 1.0 / a1)).sqrt()).abs();
    let dv3 = ((mu / r2).sqrt() - (mu * (2.0 / r2 - 1.0 / a2)).sqrt()).abs();
    let tof = std::f64::consts::PI * ((a1.powi(3) / mu).sqrt() + (a2.powi(3) / mu).sqrt());
    (dv1, dv2, dv3, tof)
}

pub fn plane_change(v: f64, di_rad: f64) -> f64 {
    2.0 * v * (di_rad.abs() / 2.0).sin()
}

#[derive(Debug, Clone)]
pub struct Stage {
    pub name: String,
    pub dry_mass: f64,
    pub propellant: f64,
    pub isp: f64,
}

pub fn tsiolkovsky(stages: &[Stage], payload: f64) -> f64 {
    let mut m: f64 = payload + stages.iter().map(|s| s.dry_mass + s.propellant).sum::<f64>();
    let mut dv = 0.0;
    for s in stages {
        let m0 = m;
        let mf = m - s.propellant;
        dv += s.isp * G0 * (m0 / mf).ln();
        m = mf - s.dry_mass;
    }
    dv
}

fn stumpff_c(z: f64) -> f64 {
    if z > 1e-6 {
        (1.0 - z.sqrt().cos()) / z
    } else if z < -1e-6 {
        ((-z).sqrt().cosh() - 1.0) / (-z)
    } else {
        0.5
    }
}
fn stumpff_s(z: f64) -> f64 {
    if z > 1e-6 {
        let s = z.sqrt();
        (s - s.sin()) / s.powi(3)
    } else if z < -1e-6 {
        let s = (-z).sqrt();
        (s.sinh() - s) / s.powi(3)
    } else {
        1.0 / 6.0
    }
}

/// Universal-variable Lambert solver. Returns departure and arrival velocity vectors.
pub fn lambert(r1: [f64; 2], r2: [f64; 2], tof: f64, mu: f64) -> Option<([f64; 2], [f64; 2])> {
    let n1 = (r1[0] * r1[0] + r1[1] * r1[1]).sqrt();
    let n2 = (r2[0] * r2[0] + r2[1] * r2[1]).sqrt();
    let cross = r1[0] * r2[1] - r1[1] * r2[0];
    let mut dtheta = ((r1[0] * r2[0] + r1[1] * r2[1]) / (n1 * n2)).clamp(-1.0, 1.0).acos();
    if cross < 0.0 {
        dtheta = 2.0 * std::f64::consts::PI - dtheta;
    }
    let a = dtheta.sin() * (n1 * n2 / (1.0 - dtheta.cos())).sqrt();
    if !a.is_finite() || a.abs() < 1e-12 {
        return None;
    }
    let y_of = |z: f64| n1 + n2 + a * (z * stumpff_s(z) - 1.0) / stumpff_c(z).sqrt();
    let tof_of = |z: f64| {
        let y = y_of(z);
        if y < 0.0 {
            return f64::NAN;
        }
        let x = (y / stumpff_c(z)).sqrt();
        (x.powi(3) * stumpff_s(z) + a * y.sqrt()) / mu.sqrt()
    };
    let f = |z: f64| {
        let y = y_of(z);
        if y < 0.0 {
            return f64::NAN;
        }
        let x = (y / stumpff_c(z)).sqrt();
        (x.powi(3) * stumpff_s(z) + a * y.sqrt()) / mu.sqrt() - tof
    };
    let mut lo = -4.0 * std::f64::consts::PI;
    while lo < 4.0 * std::f64::consts::PI.powi(2) && !(y_of(lo) > 0.0) {
        lo += 0.1;
    }
    let mut hi = lo + 0.5;
    let mut flo = f(lo);
    let mut guard = 0;
    while hi < 4.0 * std::f64::consts::PI.powi(2) && guard < 400 {
        let fhi = f(hi);
        if flo.is_finite() && fhi.is_finite() && flo * fhi <= 0.0 {
            break;
        }
        hi += 0.25;
        guard += 1;
    }
    let fhi_end = f(hi);
    if !(flo.is_finite() && fhi_end.is_finite() && flo * fhi_end <= 0.0) {
        return None;
    }
    for _ in 0..100 {
        let mid = (lo + hi) / 2.0;
        let fm = f(mid);
        if !fm.is_finite() {
            lo = mid;
            continue;
        }
        if flo * fm <= 0.0 {
            hi = mid;
        } else {
            lo = mid;
            flo = fm;
        }
    }
    let z = (lo + hi) / 2.0;
    let y = y_of(z);
    if y < 0.0 {
        return None;
    }
    let f = 1.0 - y / n1;
    let g = a * (y / mu).sqrt();
    let gdot = 1.0 - y / n2;
    let v1 = [(r2[0] - f * r1[0]) / g, (r2[1] - f * r1[1]) / g];
    let v2 = [(gdot * r2[0] - r1[0]) / g, (gdot * r2[1] - r1[1]) / g];
    Some((v1, v2))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn earth_mars_hohmann() {
        let h = hohmann(149_597_870.7, 1.523679 * 149_597_870.7, MU_SUN);
        assert!((h.dv_total - 5.594).abs() < 0.02, "{}", h.dv_total);
        assert!((h.tof_s / DAY - 258.9).abs() < 1.0);
    }

    #[test]
    fn leo_geo() {
        let h = hohmann(6778.137, 42164.0, MU_EARTH);
        assert!((h.dv_total - 3.854).abs() < 0.02);
    }

    #[test]
    fn staging() {
        let stages = vec![
            Stage { name: "S1".into(), dry_mass: 20000.0, propellant: 400000.0, isp: 300.0 },
            Stage { name: "S2".into(), dry_mass: 4000.0, propellant: 100000.0, isp: 450.0 },
        ];
        let dv = tsiolkovsky(&stages, 10000.0);
        assert!((dv - 13.322).abs() < 0.01, "{}", dv);
    }

    #[test]
    fn lambert_quarter_orbit() {
        let r = 7000.0;
        let sol = lambert([r, 0.0], [0.0, r], 2000.0, MU_EARTH);
        assert!(sol.is_some());
    }
}
