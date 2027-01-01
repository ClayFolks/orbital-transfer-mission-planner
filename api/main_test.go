// Made by Farbod Yekta.
package main

import (
	"math"
	"testing"
)

func TestMarsHohmann(t *testing.T) {
	r := hohmann(auKm, 1.523679*auKm, muSun)
	if math.Abs(r.DvTotal-5.594) > 0.02 {
		t.Fatalf("dv %.4f", r.DvTotal)
	}
	if math.Abs(r.TofDays-258.9) > 1 {
		t.Fatalf("tof %.2f", r.TofDays)
	}
}

func TestLeoGeo(t *testing.T) {
	r := hohmann(6778.137, 42164, muEarth)
	if math.Abs(r.DvTotal-3.854) > 0.02 {
		t.Fatalf("dv %.4f", r.DvTotal)
	}
}
