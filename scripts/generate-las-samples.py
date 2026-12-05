#!/usr/bin/env python3
"""
LearntoDig — Well Log modulu üçün sintetik (lakin fiziki cəhətdən uyğun) LAS nümunələri.

Forward model:
  GR    = GRclean + Vsh * (GRshale - GRclean)
  RHOB  = (1-Vsh)*[(1-phi)*rhoMa + phi*rhoFl] + Vsh*rhoShale
  NPHI  = (1-Vsh)*[phi*HI_fluid]             + Vsh*nphiShale      (qum şkalası, v/v)
  RESD  = Archie:  Rt = Rw / (phi^m * Sw^n)   (şist ilə paralel keçiricilik)
  DT    = Wyllie time-average

İşə sal:  python3 scripts/generate-las-samples.py
Nəticə:   public/las-samples/*.las
"""
import os
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "las-samples")
NULL = -999.25

RHO_MA = 2.65          # qumdaşı matriksi
RHO_SH, NPHI_SH, DT_SH, RT_SH = 2.55, 0.38, 105.0, 2.5
GR_CLEAN, GR_SHALE = 25.0, 110.0
DT_MA = 55.5

# fluid -> (density g/cc, hydrogen index, DT us/ft)
FLUIDS = {
    "water": (1.05, 1.00, 189.0),
    "oil": (0.80, 0.95, 205.0),
    "gas": (0.50, 0.50, 240.0),
}


def smooth(x, k=3):
    pad = k // 2
    xp = np.pad(x, pad, mode="edge")
    return np.convolve(xp, np.ones(k) / k, mode="valid")


def build(depth, beds, rw, rng):
    n = len(depth)
    vsh = np.full(n, 0.9)
    phi = np.full(n, 0.04)
    sw = np.ones(n)
    rho_f = np.full(n, FLUIDS["water"][0])
    hi = np.full(n, FLUIDS["water"][1])
    dt_f = np.full(n, FLUIDS["water"][2])

    for b in beds:
        m = (depth >= b["top"]) & (depth < b["base"])
        if b["lith"] == "shale":
            vsh[m] = b.get("vsh", 0.9)
            phi[m] = 0.04
            sw[m] = 1.0
        else:
            vsh[m] = b.get("vsh", 0.06)
            phi[m] = b["phi"]
            sw[m] = b.get("sw", 1.0)
            f = FLUIDS[b.get("fluid", "water")]
            rho_f[m], hi[m], dt_f[m] = f

    # kiçik təbii dəyişkənlik
    phi = np.where(vsh < 0.5, phi + 0.008 * np.sin(depth / 1.7), phi)
    vsh = np.clip(vsh + rng.normal(0, 0.012, n), 0.0, 1.0)

    # tədrici sərhədlər (1.5 ft keçid)
    for arr in (vsh, phi, sw, rho_f, hi, dt_f):
        arr[:] = smooth(arr, 3)

    gr = GR_CLEAN + vsh * (GR_SHALE - GR_CLEAN) + rng.normal(0, 2.0, n)
    rho_sand = (1 - phi) * RHO_MA + phi * rho_f
    rhob = (1 - vsh) * rho_sand + vsh * RHO_SH + rng.normal(0, 0.008, n)
    nphi = (1 - vsh) * (phi * hi) + vsh * NPHI_SH + rng.normal(0, 0.005, n)
    dt_sand = (1 - phi) * DT_MA + phi * dt_f
    dt = (1 - vsh) * dt_sand + vsh * DT_SH + rng.normal(0, 1.0, n)

    sw_c = np.clip(sw, 0.05, 1.0)
    rt_sand = rw / (np.maximum(phi, 0.02) ** 2 * sw_c ** 2)
    cond = (1 - vsh) / rt_sand + vsh / RT_SH
    resd = (1.0 / cond) * np.exp(rng.normal(0, 0.04, n))

    return {
        "GR": smooth(gr, 3),
        "RESD": resd,
        "NPHI": np.clip(nphi, 0.0, 0.6),
        "RHOB": rhob,
        "DT": smooth(dt, 3),
    }


def write_las(path, meta, depth, curves, rw, null_resd_top=0):
    step = depth[1] - depth[0]
    lines = [
        "~VERSION INFORMATION",
        " VERS.                  2.0   : CWLS LOG ASCII STANDARD - VERSION 2.0",
        " WRAP.                  NO    : ONE LINE PER DEPTH STEP",
        "~WELL INFORMATION BLOCK",
        f" STRT.FT          {depth[0]:10.1f} : START DEPTH",
        f" STOP.FT          {depth[-1]:10.1f} : STOP DEPTH",
        f" STEP.FT          {step:10.1f} : STEP",
        f" NULL.            {NULL:10.2f} : NULL VALUE",
        f" COMP.       {meta['comp']:<16} : COMPANY",
        f" WELL.       {meta['well']:<16} : WELL",
        f" FLD.        {meta['fld']:<16} : FIELD",
        f" LOC.        {meta['loc']:<16} : LOCATION",
        " CNTY.       AZERBAIJAN       : COUNTRY",
        f" DATE.       {meta['date']:<16} : DATE",
        "~CURVE INFORMATION BLOCK",
        " DEPT.FT                      : DEPTH",
        " GR  .GAPI                    : GAMMA RAY",
        " RESD.OHMM                    : DEEP RESISTIVITY",
        " NPHI.V/V                     : NEUTRON POROSITY (SANDSTONE)",
        " RHOB.G/C3                    : BULK DENSITY",
        " DT  .US/F                    : SONIC TRANSIT TIME",
        "~PARAMETER INFORMATION",
        f" RW  .OHMM          {rw:10.3f} : FORMATION WATER RESISTIVITY",
        f" RHOMA.G/C3         {RHO_MA:10.2f} : MATRIX DENSITY (SANDSTONE)",
        "~A  DEPT        GR        RESD      NPHI      RHOB      DT",
    ]
    for i, d in enumerate(depth):
        resd = NULL if i < null_resd_top else curves["RESD"][i]
        lines.append(
            f"{d:10.1f}{curves['GR'][i]:10.1f}{resd:10.2f}"
            f"{curves['NPHI'][i]:10.3f}{curves['RHOB'][i]:10.3f}{curves['DT'][i]:10.1f}"
        )
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(lines) + "\n")


WELLS = [
    dict(
        file="absheron-oil.las", seed=11, rw=0.05, null_top=2,
        meta=dict(comp="SOCAR", well="ABSHERON-1", fld="ABSHERON", loc="CASPIAN SEA", date="2024-03-15"),
        start=10180.0, stop=10240.0,
        beds=[
            dict(top=10180, base=10188, lith="shale", vsh=0.90),
            dict(top=10188, base=10196, lith="sand", phi=0.24, sw=0.28, fluid="oil"),
            dict(top=10196, base=10198, lith="sand", phi=0.05, vsh=0.10, sw=1.0, fluid="water"),  # sementlənmiş zolaq
            dict(top=10198, base=10203, lith="sand", phi=0.24, sw=0.28, fluid="oil"),
            dict(top=10203, base=10208, lith="shale", vsh=0.85),
            dict(top=10208, base=10216, lith="sand", phi=0.22, sw=0.32, fluid="oil"),
            dict(top=10216, base=10228, lith="sand", phi=0.22, sw=1.0, fluid="water"),  # OWC 10216 ft
            dict(top=10228, base=10240.5, lith="shale", vsh=0.92),
        ],
    ),
    dict(
        file="shahdeniz-gas.las", seed=23, rw=0.04, null_top=0,
        meta=dict(comp="BP-SOCAR", well="SHAH DENIZ-3", fld="SHAH DENIZ", loc="CASPIAN SEA", date="2024-06-02"),
        start=8500.0, stop=8560.0,
        beds=[
            dict(top=8500, base=8507, lith="shale", vsh=0.88),
            dict(top=8507, base=8522, lith="sand", phi=0.26, sw=0.20, fluid="gas"),
            dict(top=8522, base=8527, lith="shale", vsh=0.90),
            dict(top=8527, base=8536, lith="sand", phi=0.21, sw=0.27, fluid="gas"),
            dict(top=8536, base=8548, lith="sand", phi=0.21, sw=1.0, fluid="water"),  # GWC 8536 ft
            dict(top=8548, base=8560.5, lith="shale", vsh=0.92),
        ],
    ),
    dict(
        file="guneshli-water.las", seed=37, rw=0.12, null_top=0,
        meta=dict(comp="SOCAR", well="GUNESHLI-7", fld="GUNESHLI", loc="CASPIAN SEA", date="2024-01-20"),
        start=6200.0, stop=6260.0,
        beds=[
            dict(top=6200, base=6210, lith="shale", vsh=0.90),
            dict(top=6210, base=6221, lith="sand", phi=0.27, sw=1.0, fluid="water"),
            dict(top=6221, base=6224, lith="sand", phi=0.04, vsh=0.10, sw=1.0, fluid="water"),  # sıx zolaq
            dict(top=6224, base=6232, lith="sand", phi=0.26, sw=1.0, fluid="water"),
            dict(top=6232, base=6240, lith="shale", vsh=0.88),
            dict(top=6240, base=6252, lith="sand", phi=0.22, sw=1.0, fluid="water"),
            dict(top=6252, base=6260.5, lith="shale", vsh=0.91),
        ],
    ),
]


def main():
    os.makedirs(OUT, exist_ok=True)
    for w in WELLS:
        rng = np.random.default_rng(w["seed"])
        depth = np.arange(w["start"], w["stop"] + 0.25, 0.5)
        curves = build(depth, w["beds"], w["rw"], rng)
        write_las(os.path.join(OUT, w["file"]), w["meta"], depth, curves, w["rw"], w["null_top"])
        print("yazıldı:", w["file"], len(depth), "nümunə")


if __name__ == "__main__":
    main()
