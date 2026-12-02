"""Delta-tilt band study on a synthetic regime-switching Heston world.

Run once:  python research/Deep_Hedging/2026-11-18-delta-tilt-band/experiment.py
Every run is a trial (logged under results/research/<name>/).
All parameters live in configs/experiments/2026-11-18-delta-tilt-band.toml.
"""
import argparse
import math

import numpy as np
import pandas as pd
from scipy.stats import norm

from lsgamma import experiments

NAME = "2026-11-18-delta-tilt-band"
DAYS = 252


# ---------------------------------------------------------------- simulation
def simulate(cfg, world, rng):
    """Paths of spot, variance and regime. Index 0..warm-1 is warm-up; entry is at index `warm`."""
    s, rg = cfg["sim"], cfg["regimes"]
    n, warm, T = s["n_paths"], s["warmup_days"], s["dte_days"]
    dt = 1.0 / DAYS
    theta = np.array([rg["calm_vol"], rg["stress_vol"]]) ** 2
    mu = np.array([world["mu_calm"], world["mu_stress"]])
    pc, ps = rg["p_calm_to_stress"], rg["p_stress_to_calm"]
    state = (rng.random(n) < pc / (pc + ps)).astype(int)  # 1 = stress, stationary start
    v = theta[state].copy()
    S = np.empty((n, warm + T + 1))
    V = np.empty_like(S)
    R = np.empty_like(S, dtype=int)
    S[:, 0], V[:, 0], R[:, 0] = s["spot"], v, state
    rho = world["rho"]
    for t in range(warm + T):
        u = rng.random(n)
        state = np.where(state == 0, (u < pc).astype(int), 1 - (u < ps).astype(int))
        zs, zv = rng.standard_normal(n), rng.standard_normal(n)
        vp = np.maximum(V[:, t], 1e-8)
        sq = np.sqrt(vp * dt)
        ret = (mu[state] - 0.5 * vp) * dt + sq * (rho * zv + math.sqrt(1 - rho**2) * zs)
        vn = vp + s["kappa"] * (theta[state] - vp) * dt + s["xi"] * sq * zv
        S[:, t + 1] = S[:, t] * np.exp(ret)
        V[:, t + 1] = np.maximum(vn, 1e-8)
        R[:, t + 1] = state
    return S, V, R


def straddle(S, K, iv, tau, mult):
    sd = iv * np.sqrt(tau)
    d1 = (np.log(S / K) + 0.5 * sd**2) / sd
    d2 = d1 - sd
    call = S * norm.cdf(d1) - K * norm.cdf(d2)
    put = K * norm.cdf(-d2) - S * norm.cdf(-d1)
    delta = (norm.cdf(d1) + (norm.cdf(d1) - 1.0)) * mult
    return (call + put) * mult, delta


def book_paths(cfg, S, V, side):
    """Option value and delta (shares) of the book at each day from entry to expiry."""
    s = cfg["sim"]
    w, T = s["warmup_days"], s["dte_days"]
    K = S[:, w][:, None]
    St = S[:, w:]
    iv = np.sqrt(V[:, w:]) * (1.0 + s["vrp"])
    tau = (T - np.arange(T + 1)) / DAYS
    val = np.empty_like(St)
    dlt = np.zeros_like(St)
    val[:, :T], dlt[:, :T] = straddle(St[:, :T], K, iv[:, :T], tau[None, :T], s["mult"])
    val[:, T] = (np.abs(St[:, T] - K[:, 0])) * s["mult"]  # intrinsic at expiry
    return side * val, side * dlt


def detector(cfg, S):
    """True where rolling realized vol says 'stress'; defined for entry day .. T-1."""
    s, p = cfg["sim"], cfg["policy"]
    w, T, k = s["warmup_days"], s["dte_days"], p["detector_window"]
    r = np.diff(np.log(S), axis=1)  # r[:, i] = return from i to i+1
    out = np.zeros((S.shape[0], T), dtype=bool)
    for t in range(T):
        i = w + t  # decision at close of day i, uses returns i-k .. i-1
        rv = np.sqrt(np.mean(r[:, i - k:i] ** 2, axis=1) * DAYS)
        out[:, t] = rv > p["detector_threshold"]
    return out


# ---------------------------------------------------------------- policies
def run_policy(cfg, S, val, dlt, lo_hi):
    """lo_hi(t) -> (lo, hi) arrays (n,) of net-delta band for day t. Returns net P&L and diagnostics."""
    s, c = cfg["sim"], cfg["costs"]
    w, T = s["warmup_days"], s["dte_days"]
    St = S[:, w:]
    n = St.shape[0]
    h = np.zeros(n)  # share position
    share_pnl = np.zeros(n)
    cost = np.full(n, 4 * c["commission_option"])  # 2 legs, open + close
    orders = np.zeros(n)
    net_log = np.zeros((n, T))

    def trade(q):
        q = np.round(q)
        fee = np.where(q != 0, np.maximum(c["min_per_order"], c["commission_share"] * np.abs(q))
                       + c["share_half_spread"] * np.abs(q), 0.0)
        return fee, (q != 0)

    for t in range(T):
        lo, hi = lo_hi(t)
        net = dlt[:, t] + h
        target = np.clip(net, lo, hi)  # nearest band edge if outside
        q = target - net
        fee, did = trade(q)
        cost += fee
        orders += did
        h = h + np.where(did, np.round(q), 0.0)
        net_log[:, t] = dlt[:, t] + h
        share_pnl += h * (St[:, t + 1] - St[:, t])
    fee, did = trade(-h)  # unwind at expiry
    cost += fee
    orders += did
    option_pnl = val[:, T] - val[:, 0]
    net = option_pnl + share_pnl - cost
    return {"net": net, "option": option_pnl, "share": share_pnl, "cost": cost,
            "orders": orders, "mean_net_delta": net_log.mean(axis=1)}


def policies(cfg, stress_rv, stress_true):
    p = cfg["policy"]
    wd, k = p["width"], p["tilt"]
    z = lambda x: (lambda t: (np.full(stress_rv.shape[0], x[0], float), np.full(stress_rv.shape[0], x[1], float)))
    out = {
        "neutral0": z((0, 0)),
        "sym_band": z((-wd / 2, wd / 2)),
        "tilt_up": z((0, k)),
        "tilt_down": z((-k, 0)),
    }

    def regime(mask):
        def f(t):
            m = mask[:, t]
            return np.where(m, -k, 0.0), np.where(m, 0.0, k)
        return f
    out["regime_rv"] = regime(stress_rv)
    out["regime_oracle"] = regime(stress_true)
    for cen in p["sweep_centers"]:
        out[f"sweep_{cen:+d}"] = z((cen - wd / 2, cen + wd / 2))
    return out


# ---------------------------------------------------------------- metrics
def es5(x):
    q = np.quantile(x, 0.05)
    return x[x <= q].mean()


def paired(a, b):
    d = a - b
    m, se = d.mean(), d.std(ddof=1) / math.sqrt(len(d))
    t = m / se if se > 0 else float("nan")
    need = (2 * d.std(ddof=1) / m) ** 2 if m != 0 else float("inf")  # trades for t = 2
    return m, m - 1.96 * se, m + 1.96 * se, need


def run(cfg):
    rows, diffs = [], []
    for wname, world in cfg["worlds"].items():
        rng = np.random.default_rng(cfg["sim"]["seed"])  # same paths for every world's side/policy
        S, V, R = simulate(cfg, world, rng)
        w, T = cfg["sim"]["warmup_days"], cfg["sim"]["dte_days"]
        srv = detector(cfg, S)
        strue = (R[:, w:w + T] == 1)
        pols = policies(cfg, srv, strue)
        agree = float((srv == strue).mean())
        for side_name, side in (("short", -1), ("long", +1)):
            val, dlt = book_paths(cfg, S, V, side)
            res = {name: run_policy(cfg, S, val, dlt, f) for name, f in pols.items()}
            for name, r in res.items():
                rows.append({"world": wname, "side": side_name, "policy": name,
                             "mean_net": r["net"].mean(), "sd": r["net"].std(ddof=1),
                             "sharpe_trade": r["net"].mean() / r["net"].std(ddof=1),
                             "es5": es5(r["net"]), "share_pnl": r["share"].mean(),
                             "option_pnl": r["option"].mean(), "cost": r["cost"].mean(),
                             "orders": r["orders"].mean(), "mean_net_delta": r["mean_net_delta"].mean(),
                             "detector_agree": agree})
            base = res["sym_band"]["net"]
            for name in ("regime_rv", "regime_oracle", "tilt_up", "tilt_down", "neutral0"):
                m, lo, hi, need = paired(res[name]["net"], base)
                diffs.append({"world": wname, "side": side_name, "policy": name, "vs": "sym_band",
                              "diff_mean": m, "ci_lo": lo, "ci_hi": hi, "trades_for_t2": need,
                              "years_for_t2": need / (DAYS / T),
                              "es_ratio": es5(res[name]["net"]) / es5(base)})
    return pd.DataFrame(rows), pd.DataFrame(diffs)


def verdict(diffs):
    d = diffs[(diffs.side == "short") & (diffs.policy == "regime_rv")].set_index("world")
    a, b = d.loc["A_drift_leverage"], d.loc["B_null_leverage"]
    b1 = a.ci_lo > 0
    b2 = a.es_ratio <= 1.10  # ratio of (negative) ES values: <=1.10 means tail no more than 10% worse
    b3 = not (b.ci_lo > 0)
    return {"bar1_A_diff_ci_above_0": bool(b1), "bar2_A_es_within_10pct": bool(b2),
            "bar3_B_control_not_positive": bool(b3), "PASS": bool(b1 and b2 and b3)}


def main():
    argparse.ArgumentParser(description=NAME).parse_args()
    cfg = experiments.load_config(NAME)
    run_dir = experiments.start_run(NAME, cfg)
    res, diffs = run(cfg)
    experiments.save(run_dir, res, "policies")
    experiments.save(run_dir, diffs, "paired_vs_sym_band")
    pd.set_option("display.width", 220, "display.max_columns", 30, "display.float_format", "{:.2f}".format)
    print(res.to_string(index=False))
    print()
    print(diffs.to_string(index=False))
    print()
    print(verdict(diffs))
    print(f"run saved to {run_dir} (trial {len(experiments.trials(NAME))})")


if __name__ == "__main__":
    main()
