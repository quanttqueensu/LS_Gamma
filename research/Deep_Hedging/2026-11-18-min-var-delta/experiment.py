"""Hull-White (2017) minimum-variance delta: estimator, out-of-sample test, planted-coefficient validation.

    delta_MV = delta_BS + vega / (S * sqrt(T)) * (a + b*delta + c*delta^2)

a, b, c: pooled OLS of the daily change in implied vol on dS / (S*sqrt(T)) * (1, delta, delta^2),
delta = call-equivalent Black-Scholes delta (put delta + 1).

    python research/Deep_Hedging/2026-11-18-min-var-delta/experiment.py                 # synthetic validation
    python research/Deep_Hedging/2026-11-18-min-var-delta/experiment.py --real          # R2 snapshots (dev window)
Every run is a trial. Parameters live in configs/experiments/2026-11-18-min-var-delta.toml.
"""
import argparse
import math
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.special import ndtr

from lsgamma import experiments

NAME = "2026-11-18-min-var-delta"
BASIS = 3  # 1, delta, delta^2


# ------------------------------------------------------------------ Black-Scholes (r = 0, q = 0)
def bs(S, K, T, sig, call):
    sd = sig * np.sqrt(T)
    d1 = (np.log(S / K) + 0.5 * sd**2) / sd
    d2 = d1 - sd
    call_px = S * ndtr(d1) - K * ndtr(d2)
    put_px = K * ndtr(-d2) - S * ndtr(-d1)
    delta = np.where(call, ndtr(d1), ndtr(d1) - 1.0)
    vega = S * np.sqrt(T) * np.exp(-0.5 * d1**2) / math.sqrt(2 * math.pi)  # per 1.00 of vol
    return np.where(call, call_px, put_px), delta, vega, ndtr(d1)


# ------------------------------------------------------------------ synthetic panel
def synth_panel(cfg, world, rng):
    """Long panel of option-days. Each option's IV follows the planted Hull-White response."""
    s = cfg["sim"]
    n, td = s["days"], s["trading_days"]
    dt = 1.0 / td
    z = rng.standard_normal(n)
    S = s["spot"] * np.exp(np.concatenate([[0.0], np.cumsum(-0.5 * s["spot_vol"]**2 * dt
                                                          + s["spot_vol"] * math.sqrt(dt) * z[:-1])]))
    u = rng.standard_normal(n) * s["common_iv_sd"]
    strikes = np.arange(s["spot"] * 0.4, s["spot"] * 1.8, s["strike_step"])
    frames = []
    for e in range(1, n // s["expiry_every"] + 2):
        exp_day = e * s["expiry_every"]
        first = max(0, exp_day - 2 * s["expiry_every"])
        last = min(exp_day - 1, n - 1)  # last day on which it still has time left
        days = np.arange(first, last + 1)
        if len(days) < 2:
            continue
        K = strikes[None, :]
        iv = np.empty((len(days), len(strikes)))
        iv[0] = s["base_iv"] + rng.standard_normal(len(strikes)) * 0.01
        T = (exp_day - days) / td
        for i in range(len(days) - 1):
            d = days[i]
            _, dcall, _, _ = bs(S[d], strikes, T[i], iv[i], True)
            g = world["a"] + world["b"] * dcall + world["c"] * dcall**2
            dS = S[d + 1] - S[d]
            step = (s["iv_kappa"] * (s["base_iv"] - iv[i]) * dt + g * dS / (S[d] * math.sqrt(T[i]))
                    + u[d + 1] + rng.standard_normal(len(strikes)) * s["idio_iv_sd"])
            iv[i + 1] = np.clip(iv[i] + step, 0.04, 1.5)
        for right in (True, False):
            px, dl, _, _ = bs(S[days][:, None], K, T[:, None], iv, right)
            frames.append(pd.DataFrame({
                "date": np.repeat(days, len(strikes)), "expiry": exp_day,
                "strike": np.tile(strikes, len(days)), "call": right,
                "S": np.repeat(S[days], len(strikes)), "iv": iv.ravel(), "price": px.ravel(),
                "T": np.repeat(T, len(strikes))}))
    return pd.concat(frames, ignore_index=True)


# ------------------------------------------------------------------ real panel (R2 snapshots)
def real_panel(cfg):
    d = cfg["data"]
    root = Path(experiments.REPO) / d["root"]
    if not root.exists():
        raise SystemExit(f"{root} not found: build it with `python -m lsgamma.history.build` "
                         "(needs R2 credentials). Real mode was not run.")
    frames = []
    for day in sorted(p for p in root.iterdir() if p.is_dir()):
        if not (d["start"] <= day.name <= d["end"]):
            continue
        f = day / d["time"] / "chain.parquet"
        if not f.exists():
            continue
        c = pd.read_parquet(f, columns=["asof", "expiry", "dte", "strike", "right", "mid", "iv", "und_price"])
        c = c.dropna(subset=["mid", "iv", "und_price"])
        frames.append(pd.DataFrame({
            "date": pd.Timestamp(day.name), "expiry": pd.to_datetime(c["expiry"]),
            "strike": c["strike"].to_numpy(), "call": (c["right"].astype(str).str.upper().str[0] == "C").to_numpy(),
            "S": c["und_price"].to_numpy(), "iv": c["iv"].to_numpy(), "price": c["mid"].to_numpy(),
            "T": c["dte"].to_numpy() / 365.0}))
    if not frames:
        raise SystemExit("no chain snapshots in the date range")
    p = pd.concat(frames, ignore_index=True)
    codes = {dt: i for i, dt in enumerate(sorted(p["date"].unique()))}
    p["date"] = p["date"].map(codes)
    return p


# ------------------------------------------------------------------ pairs, regression, hedge error
def make_pairs(panel, cfg):
    """Join each option-day to the same option on the next trading day, apply the filters."""
    e = cfg["estimate"]
    key = ["expiry", "strike", "call"]
    p = panel.copy()
    p["delta"], p["vega"], p["delta_call"] = (lambda r: (r[1], r[2], r[3]))(
        bs(p["S"].to_numpy(), p["strike"].to_numpy(), p["T"].to_numpy(), p["iv"].to_numpy(), p["call"].to_numpy()))
    nxt = p[key + ["date", "S", "iv", "price"]].copy()
    nxt["date"] -= 1
    m = p.merge(nxt, on=key + ["date"], suffixes=("", "1"))
    td = cfg["sim"]["trading_days"]
    keep = ((m["T"] * td >= e["dte_min"]) & (m["T"] * td <= e["dte_max"])
            & (np.abs(np.log(m["strike"] / m["S"])) <= e["abs_log_moneyness"])
            & (m["delta_call"] >= e["delta_min"]) & (m["delta_call"] <= e["delta_max"])
            & ((m["iv1"] - m["iv"]).abs() <= e["max_abs_div"]) & (m["price"] > 0.05) & (m["price1"] > 0.0))
    m = m[keep].copy()
    m["x"] = (m["S1"] - m["S"]) / (m["S"] * np.sqrt(m["T"]))
    m["div"] = m["iv1"] - m["iv"]
    return m.reset_index(drop=True)


def design(m):
    dc = m["delta_call"].to_numpy()
    return np.column_stack([m["x"].to_numpy() * dc**k for k in range(BASIS)])


def fit(m):
    """Pooled OLS, standard errors clustered by day. Returns beta (3,), cov (3,3)."""
    X, y = design(m), m["div"].to_numpy()
    xtx_inv = np.linalg.inv(X.T @ X)
    beta = xtx_inv @ X.T @ y
    score = pd.DataFrame(X * (y - X @ beta)[:, None]).groupby(m["date"].to_numpy()).sum().to_numpy()
    return beta, xtx_inv @ (score.T @ score) @ xtx_inv


def hedge_errors(m, beta):
    ds = (m["S1"] - m["S"]).to_numpy()
    dc = m["delta_call"].to_numpy()
    adj = m["vega"].to_numpy() / (m["S"].to_numpy() * np.sqrt(m["T"].to_numpy())) * (
        beta[0] + beta[1] * dc + beta[2] * dc**2)
    dp = (m["price1"] - m["price"]).to_numpy()
    d_bs = m["delta"].to_numpy()
    return dp - d_bs * ds, dp - (d_bs + adj) * ds


def gain(m, beta, mask=None):
    e_bs, e_mv = hedge_errors(m, beta)
    if mask is not None:
        e_bs, e_mv = e_bs[mask], e_mv[mask]
    return 1.0 - e_mv.var() / e_bs.var()


def walk_forward(m, cfg):
    e = cfg["estimate"]
    days = np.sort(m["date"].unique())
    rows = []
    for start in range(e["fit_days"], len(days) - e["test_days"] + 1, e["test_days"]):
        tr = m[m["date"].isin(days[start - e["fit_days"]:start])]
        te = m[m["date"].isin(days[start:start + e["test_days"]])]
        if len(tr) < 300 or len(te) < 300:
            continue
        beta, _ = fit(tr)
        atm = (np.abs(te["delta_call"] - 0.5) < 0.1).to_numpy()
        rows.append({"block_start_day": int(days[start]), "gain_all": gain(te, beta),
                     "gain_atm": gain(te, beta, atm), "a": beta[0], "b": beta[1], "c": beta[2]})
    return pd.DataFrame(rows)


def desk_shift(cfg, beta, spot=None, iv=None):
    """Net Black-Scholes delta (shares, options + stock) that minimum-variance hedging holds for a
    SHORT 1-contract ATM straddle. Negative = run net delta below zero. Sign: the book's effective
    delta is -2*mult*adj per share, so the stock hedge is the opposite and net BS delta = 2*mult*adj."""
    d, s = cfg["desk"], cfg["sim"]
    spot = spot or s["spot"]
    iv = iv or s["base_iv"]
    T = d["straddle_dte_days"] / 365.0
    _, _, vega, dcall = bs(spot, spot, T, iv, True)
    g = beta[0] + beta[1] * dcall + beta[2] * dcall**2
    per_option = float(vega / (spot * math.sqrt(T)) * g)  # delta_MV - delta_BS, per share
    return 2 * d["mult"] * per_option  # short call + short put, same adjustment each


# ------------------------------------------------------------------ run
def evaluate(cfg, panel, truth=None):
    m = make_pairs(panel, cfg)
    beta, cov = fit(m)
    se = np.sqrt(np.diag(cov))
    wf = walk_forward(m, cfg)
    out = {"n_pairs": len(m), "a": beta[0], "b": beta[1], "c": beta[2],
           "se_a": se[0], "se_b": se[1], "se_c": se[2],
           "gain_in_sample": gain(m, beta),
           "gain_oos_median": wf["gain_all"].median(), "gain_oos_atm_median": wf["gain_atm"].median(),
           "share_blocks_gain_pos": float((wf["gain_all"] > 0).mean()), "n_blocks": len(wf),
           "straddle_short_net_delta_target": desk_shift(cfg, beta)}
    if truth:
        t = np.array([truth["a"], truth["b"], truth["c"]])
        out.update({"covers_truth": bool(np.all(np.abs(beta - t) <= 1.96 * se)),
                    "true_straddle_short_net_delta_target": desk_shift(cfg, t)})
    return out, wf


def verdict(res):
    p, n = res["planted"], res["null"]
    cov0 = all(abs(n[k]) <= 1.96 * n["se_" + k] for k in "abc")
    b = {"1_planted_ci_covers": p["covers_truth"], "2_planted_oos_gain_pos_90pct": p["share_blocks_gain_pos"] >= 0.90,
         "3_null_ci_covers_0": cov0, "4_null_median_gain_within_0.5pct": abs(n["gain_oos_median"]) <= 0.005}
    return {**b, "PASS": all(b.values())}


def main():
    ap = argparse.ArgumentParser(description=NAME)
    ap.add_argument("--real", action="store_true", help="run on R2 snapshots (dev window)")
    args = ap.parse_args()
    cfg = experiments.load_config(NAME)
    run_dir = experiments.start_run(NAME, cfg)
    pd.set_option("display.width", 220, "display.max_columns", 30, "display.float_format", "{:.4f}".format)
    if args.real:
        res, wf = evaluate(cfg, real_panel(cfg))
        print(pd.Series(res)); print(wf.to_string(index=False))
        experiments.save(run_dir, wf, "real_walk_forward")
    else:
        res = {}
        for wname, world in cfg["worlds"].items():
            res[wname], wf = evaluate(cfg, synth_panel(cfg, world, np.random.default_rng(cfg["sim"]["seed"])), world)
            experiments.save(run_dir, wf, f"walk_forward_{wname}")
        print(pd.DataFrame(res).T.to_string())
        print(verdict(res))
        experiments.save(run_dir, pd.DataFrame(res).T.reset_index(), "summary")
    print(f"run saved to {run_dir} (trial {len(experiments.trials(NAME))})")


if __name__ == "__main__":
    main()
