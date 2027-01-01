// Made by Farbod Yekta.
use orbital_transfer_core::{hohmann, tsiolkovsky, Stage, DAY, MU_EARTH, MU_SUN};

fn main() {
    let mars = hohmann(149_597_870.7, 1.523679 * 149_597_870.7, MU_SUN);
    println!("Earth-Mars Hohmann: dv1 {:.3} km/s, dv2 {:.3} km/s, total {:.3} km/s, TOF {:.1} d",
        mars.dv1, mars.dv2, mars.dv_total, mars.tof_s / DAY);
    let geo = hohmann(6778.137, 42164.0, MU_EARTH);
    println!("LEO-GEO Hohmann: total {:.3} km/s, TOF {:.2} h", geo.dv_total, geo.tof_s / 3600.0);
    let stages = vec![
        Stage { name: "Stage 1".into(), dry_mass: 22000.0, propellant: 410000.0, isp: 311.0 },
        Stage { name: "Stage 2".into(), dry_mass: 4500.0, propellant: 107000.0, isp: 348.0 },
    ];
    println!("Two-stage ideal delta-v: {:.3} km/s", tsiolkovsky(&stages, 8000.0));
}
