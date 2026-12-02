"""Band-width sweep. Reuses the simulator in ../2026-11-18-delta-tilt-band/experiment.py."""
import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "2026-11-18-delta-tilt-band"))
import experiment as base  # noqa: E402
from lsgamma import experiments  # noqa: E402

NAME = "2026-11-18-delta-band-width"


def policies(cfg, rv):
    n = rv.shape[0]
    f = lambda lo, hi: (lambda t: (np.full(n, float(lo)), np.full(n, float(hi))))

    def regime(w):
        return lambda t: (np.where(rv[:, t], -w, 0.0), np.where(rv[:, t], 0.0, w))
    out = {}
    for w in cfg["policy"]["widths"]:
        out[("sym", w)] = f(-w / 2, w / 2)
        out[("up", w)] = f(0, w)
        out[("regime", w)] = regime(w)
    return out


def run(cfg):
    rows, diffs = [], []
    for wname, world in cfg["worlds"].items():
        S, V, R = base.simulate(cfg, world, np.random.default_rng(cfg["sim"]["seed"]))
        rv = base.detector(cfg, S)
        pols = policies(cfg, rv)
        for side_name, side in (("short", -1), ("long", 1)):
            val, dlt = base.book_paths(cfg, S, V, side)
            res = {k: base.run_policy(cfg, S, val, dlt, f) for k, f in pols.items()}
            ref_es = base.es5(res[("sym", 0)]["net"])
            ref_sh = res[("sym", 0)]["net"].mean() / res[("sym", 0)]["net"].std(ddof=1)
            for (shape, w), r in res.items():
                x = r["net"]
                es, sh = base.es5(x), x.mean() / x.std(ddof=1)
                rows.append({"world": wname, "side": side_name, "shape": shape, "width": w,
                             "mean_net": x.mean(), "sd": x.std(ddof=1), "sharpe": sh, "es5": es,
                             "es_vs_zero": es / ref_es, "sharpe_vs_zero": sh - ref_sh,
                             "share_pnl": r["share"].mean(), "cost": r["cost"].mean(),
                             "orders": r["orders"].mean(), "mean_net_delta": r["mean_net_delta"].mean()})
                if shape == "regime":
                    m, lo, hi, need = base.paired(x, res[("sym", w)]["net"])
                    diffs.append({"world": wname, "side": side_name, "width": w, "diff_mean": m,
                                  "ci_lo": lo, "ci_hi": hi, "trades_for_t2": need,
                                  "es_ratio_vs_sym": es / base.es5(res[("sym", w)]["net"])})
    return pd.DataFrame(rows), pd.DataFrame(diffs)


def main():
    argparse.ArgumentParser(description=NAME).parse_args()
    cfg = experiments.load_config(NAME)
    run_dir = experiments.start_run(NAME, cfg)
    res, diffs = run(cfg)
    experiments.save(run_dir, res, "widths")
    experiments.save(run_dir, diffs, "regime_vs_sym")
    pd.set_option("display.width", 250, "display.max_columns", 30, "display.float_format", "{:.2f}".format)
    s = res[(res.side == "short") & (res.world != "C_drift_noleverage")]
    print(s.to_string(index=False)); print(); print(diffs[diffs.side == "short"].to_string(index=False))
    print(f"run saved to {run_dir} (trial {len(experiments.trials(NAME))})")


if __name__ == "__main__":
    main()
