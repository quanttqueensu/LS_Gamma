# Hypothesis: a regime-gated "slightly above zero" delta band beats a symmetric band of the same width

> Fill this card in **before** running anything. Don't change the pass bar after you've seen results.
> If you must change it, add a dated note under "Changes" saying what and why.

| | |
|---|---|
| **Experiment** | `2026-11-18-delta-tilt-band` (config: `configs/experiments/2026-11-18-delta-tilt-band.toml`) |
| **Topic** | Deep_Hedging (feeds Agentic_Routing: regime detection) |
| **Owner** | Zach Glazer (zg-branch) |
| **Status** | passed (synthetic only; trial 1 on 2026-11-18; real-data test not run) |
| **Started** | 2026-11-18 |

## Hypothesis
Holding net delta inside a band that sits slightly above zero ([0, +10] shares) only while a rolling-vol detector says "calm", and inside [-10, 0] when it says "stress", gives higher net P&L per trade than a symmetric band [-5, +5] of the same width, with no worse tail, in a world where calm regimes carry positive drift. In a zero-drift world the same rule must NOT beat the symmetric band (falsification control).

## Why it matters for the desk
The desk hedges to exactly zero (or a 10-share band, `2026-10-16-hedge-band`). A tilt is a small directional view that costs nothing extra in fees (the band already exists). Two forces point in opposite directions, and nothing in the repo says which wins:
- **Drift:** SPY has a positive equity premium that is concentrated in calm regimes, so net delta slightly above zero earns it.
- **Leverage / minimum-variance delta (Hull and White 2017):** with negative spot-vol correlation, a short-vol book is implicitly long spot, so the variance-minimising Black-Scholes net delta is slightly *negative* for shorts and slightly *positive* for longs.
So the tilt may be worth keeping above zero for long gamma and below zero for short gamma. The desk trades both sides, so this decides which side gets which sign. See the literature note in this folder.

## Data
- Synthetic only: regime-switching Heston (CIR variance, 2 regimes: calm 14% / stress 30% vol, regime-dependent drift, spot-vol correlation rho). No R2 or WRDS data, so nothing here is licensed. All parameters are in the TOML.
- Three worlds: **A** drift + leverage (primary), **B** zero drift + leverage (control), **C** drift, no leverage (isolates the leverage effect).
- **Hold-out:** not applicable to the synthetic study. Any follow-up on real R2 data (the "If it passes" step) uses the desk hold-out, 2025-01-01 to 2026-07-10, once.

## Method
- One 1-contract (100 shares) ATM straddle, sold (primary) or bought (side sensitivity), 21 trading days to expiry, priced with Black-Scholes at IV = sqrt(v) * 1.15 (a 15% variance risk premium), marked each day, settled at intrinsic.
- Hedge once a day. Each policy has a target band [lo, hi] on net delta (shares). If net delta is outside the band, trade the minimum number of shares to the nearest edge (Whalley-Wilmott style). Costs as live: $0.005/share, $1 minimum per order, 0.5 cent half-spread, option commissions $0.65 per contract per side.
- Policies (the same 40,000 paths for each):
  - `neutral0`: hedge to zero every day (the live default).
  - `sym_band`: [-5, +5] (**the comparison**).
  - `tilt_up`: [0, +10] static.
  - `regime_rv`: [0, +10] if the rolling 10-day realized vol is below 21%, else [-10, 0] (**primary**).
  - `regime_oracle`: same rule using the true regime (an upper bound on what detection can give).
  - `tilt_down`: [-10, 0] static (reference for the leverage effect).
- Sensitivity (cannot change the verdict): band centers -20 to +20 at width 10; long straddle instead of short.

## Metric and pass bar
Primary: short straddle, `regime_rv` against `sym_band`, paired by path.
1. In world A, mean net P&L difference > 0 with the paired 95% interval excluding 0.
2. In world A, |ES 5%| of `regime_rv` <= 1.10 x |ES 5%| of `sym_band`.
3. In world B (control), the paired 95% interval of the difference must NOT be strictly above 0. If the rule "wins" with no drift, the edge is a mark-to-IV or cost artifact, and the pass is void.

All three = pass. Anything else = fail. Report the trial count (every run is one trial) and, for each world, the number of 21-day trades needed for a t-stat of 2 on the difference (the real-data detectability check).

## If it passes
It only shows the mechanism works in a world built to contain it. The next step is a real test: `python -m lsgamma.backtest.run --exp <name>` with a tilt option added to `lsgamma.backtest.engine.hedge` and `portfolio.rebalance`, on the R2 development window (2014-06-02 to 2024-12-31), then one hold-out run, then shadow mode, then a PM decision. If it fails, the desk keeps the zero (or symmetric-band) hedge.

## Changes
- (dated notes, if the plan had to change)
- 2026-11-18: run once on 40,000 paths (trial 1; a 3,000-path smoke test came first and was not logged). Pass bar unchanged. Result: all three bars pass, but bar 2 is close (ES ratio 1.07 against 1.10) and the effect needs about 380 trades for t = 2. See `literature.md`. `summary.md` is for Zach to write.
- 2026-12-02: `summary.md` added. Status unchanged.
