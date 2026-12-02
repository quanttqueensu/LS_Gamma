# Hypothesis: the Hull-White minimum-variance delta machinery recovers a planted adjustment and lowers hedge-error variance only when one exists

> Fill this card in **before** running anything. Don't change the pass bar after you've seen results.

| | |
|---|---|
| **Experiment** | `2026-11-18-min-var-delta` (config: `configs/experiments/2026-11-18-min-var-delta.toml`) |
| **Topic** | Deep_Hedging |
| **Owner** | Zach Glazer (zg-branch) |
| **Status** | passed (synthetic validation only; real-data mode not run) |
| **Started** | 2026-11-18 |

## Hypothesis
Regressing daily changes in option implied vol on dS / (S sqrt(T)) x (1, delta, delta^2) recovers a, b, c that were planted into a synthetic surface, and swapping the Black-Scholes delta for delta_MV = delta_BS + vega / (S sqrt(T)) x (a + b delta + c delta^2) cuts out-of-sample hedge-error variance in the planted world and does not in a world with no planted effect.

## Why it matters for the desk
Step 1 of the delta-tilt follow-up. The synthetic tilt study could not show Hull-White's leverage effect, and a drift tilt only makes sense once we know which way the variance-minimising delta leans for the desk's shorts and longs. The real answer needs R2 surfaces. This card makes sure the estimator and the hedge-error test are right before they touch licensed data, and writes the loader against the real snapshot schema (`chain.parquet`: `und_price`, `iv`, `delta`, `expiry`, `strike`, `right`).

## Data
- Synthetic only: 1,500 trading days of GBM spot (16% vol) and an option panel where each option's IV moves by the planted adjustment plus a common and an idiosyncratic shock. World `planted`: (a, b, c) = (-0.25, 0.10, 0.05). World `null`: (0, 0, 0).
- No R2 or WRDS data is used here. Real-data mode exists in the script and is not run in this experiment.

## Method
- Prices and deltas: Black-Scholes with r = 0, no dividends, vega per 1.00 of vol (own calculation). Call-equivalent delta (put delta + 1) in the regression, since a call and a put at one strike share one IV.
- Regression: pooled OLS of the daily IV change, standard errors clustered by day.
- Out-of-sample: fit on the previous 252 days, hedge the next 63; gain = 1 - Var(error under delta_MV) / Var(error under delta_BS), error = option P&L - delta x dS, pooled over option-days, repeated for each block. Also reported for near-ATM options (|call delta - 0.5| < 0.1).
- Desk read-out: the net Black-Scholes delta (shares, options plus stock) that minimum-variance hedging holds for a short 1-contract ATM 30-day straddle, from the full-sample fit. Negative means run net delta below zero.

## Metric and pass bar
All must hold:
1. Planted world: the 95% interval of each of a, b, c contains the planted value.
2. Planted world: gain is positive in at least 90% of the out-of-sample blocks.
3. Null world: the 95% interval of each of a, b, c contains 0.
4. Null world: median out-of-sample gain is between -0.5% and +0.5%.

## If it passes
Run real-data mode on the R2 development window only (2014-06-02 to 2024-12-31): coefficients by year, out-of-sample gain, and the straddle net-delta target in shares. Compare with the 5 to 10 share band widths from `2026-11-18-delta-band-width`. The hold-out is untouched.

## Changes
- (dated notes)
- 2026-11-18 (before the logged run): a smoke test on 800 days (not logged) found two things, neither touching the pass bar. (1) The desk read-out had the wrong sign (it printed the book's effective delta, not the net delta to hold); fixed and renamed `straddle_short_net_delta_target`. (2) 10-dollar strikes gave too few option-days per block, so `strike_step` went from 10 to 5 and the minimum block size from 1,000 to 300 rows.
- 2026-11-18: logged run (trial 1, seed 20261118, 1,500 days). All four bars pass. Planted: a, b, c = -0.262, 0.114, 0.036 (planted -0.25, 0.10, 0.05; all inside 95% intervals), out-of-sample gain median 21.0% (ATM 23.1%), positive in 18 of 19 blocks. Null: a, b, c = -0.008, -0.010, 0.009 (all cover 0), median gain +0.04%. The real-data loader was checked by writing the planted panel out in the `chain.parquet` schema and reading it back (recovered -0.256, 0.103, 0.051); that check is not logged. Real mode has not been run on R2: no credentials or data here.
- 2026-12-02: `summary.md` added. Status unchanged.
