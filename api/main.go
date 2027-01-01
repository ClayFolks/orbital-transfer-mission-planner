// Made by Farbod Yekta.
// Orbital Transfer & Delta-V Mission Planner - RESTful mission planning service.
//
//	GET /api/transfer?from=earth&to=mars
//	GET /api/transfer?r1=6778.137&r2=42164&mu=earth
//	POST /api/staging  {"payload":8000,"stages":[{"name":"Stage 1","dryMass":22000,"propellant":410000,"isp":311}]}
package main

import (
	"encoding/json"
	"log"
	"math"
	"net/http"
	"os"
	"strconv"
)

const (
	muSun   = 1.32712440018e11
	muEarth = 398600.4418
	auKm    = 149597870.7
	g0      = 9.80665e-3
	day     = 86400.0
)

var planetAU = map[string]float64{"venus": 0.723332, "earth": 1.0, "mars": 1.523679, "jupiter": 5.2044}

type transferResult struct {
	R1Km     float64 `json:"r1_km"`
	R2Km     float64 `json:"r2_km"`
	Dv1      float64 `json:"dv1_km_s"`
	Dv2      float64 `json:"dv2_km_s"`
	DvTotal  float64 `json:"dv_total_km_s"`
	TofDays  float64 `json:"tof_days"`
	Transfer float64 `json:"transfer_semi_major_axis_km"`
}

func hohmann(r1, r2, mu float64) transferResult {
	at := (r1 + r2) / 2
	dv1 := math.Abs(math.Sqrt(mu*(2/r1-1/at)) - math.Sqrt(mu/r1))
	dv2 := math.Abs(math.Sqrt(mu/r2) - math.Sqrt(mu*(2/r2-1/at)))
	tof := math.Pi * math.Sqrt(math.Pow(at, 3)/mu)
	return transferResult{r1, r2, dv1, dv2, dv1 + dv2, tof / day, at}
}

func transferHandler(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	var r1, r2, mu float64
	if from, to := q.Get("from"), q.Get("to"); from != "" && to != "" {
		a, ok1 := planetAU[from]
		b, ok2 := planetAU[to]
		if !ok1 || !ok2 {
			http.Error(w, `{"error":"unknown planet"}`, http.StatusBadRequest)
			return
		}
		r1, r2, mu = a*auKm, b*auKm, muSun
	} else {
		var err error
		r1, err = strconv.ParseFloat(q.Get("r1"), 64)
		r2, err2 := strconv.ParseFloat(q.Get("r2"), 64)
		if err != nil || err2 != nil || r1 <= 0 || r2 <= 0 {
			http.Error(w, `{"error":"provide from/to planets or positive r1 and r2 in km"}`, http.StatusBadRequest)
			return
		}
		mu = muEarth
		if q.Get("mu") == "sun" {
			mu = muSun
		}
	}
	writeJSON(w, hohmann(r1, r2, mu))
}

type stage struct {
	Name       string  `json:"name"`
	DryMass    float64 `json:"dryMass"`
	Propellant float64 `json:"propellant"`
	Isp        float64 `json:"isp"`
}

type stagingRequest struct {
	Payload float64 `json:"payload"`
	Stages  []stage `json:"stages"`
}

func stagingHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, `{"error":"POST required"}`, http.StatusMethodNotAllowed)
		return
	}
	var req stagingRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || len(req.Stages) == 0 || req.Payload < 0 {
		http.Error(w, `{"error":"invalid staging payload"}`, http.StatusBadRequest)
		return
	}
	m := req.Payload
	for _, s := range req.Stages {
		if s.Propellant < 0 || s.DryMass < 0 || s.Isp <= 0 {
			http.Error(w, `{"error":"stage masses must be non-negative and Isp positive"}`, http.StatusBadRequest)
			return
		}
		m += s.DryMass + s.Propellant
	}
	liftoff := m
	dv := 0.0
	rows := []map[string]any{}
	for _, s := range req.Stages {
		m0 := m
		mf := m - s.Propellant
		d := s.Isp * g0 * math.Log(m0/mf)
		rows = append(rows, map[string]any{"name": s.Name, "m0_kg": m0, "mf_kg": mf, "dv_km_s": d, "mass_ratio": m0 / mf})
		dv += d
		m = mf - s.DryMass
	}
	writeJSON(w, map[string]any{"dv_total_km_s": dv, "liftoff_mass_kg": liftoff, "payload_fraction": req.Payload / liftoff, "stages": rows})
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func main() {
	http.HandleFunc("/api/transfer", transferHandler)
	http.HandleFunc("/api/staging", stagingHandler)
	port := os.Getenv("PORT")
	if port == "" {
		port = "8788"
	}
	log.Printf("mission planning API on http://127.0.0.1:%s", port)
	log.Fatal(http.ListenAndServe("127.0.0.1:"+port, nil))
}
