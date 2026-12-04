# Hypothesis: A +10-share capped SPY tilt on the short-put book improves net P&L and Sharpe at both spread assumptions, in the full development window and each half, within fixed tail and event limits.

> Plan frozen before the first registered trial. Any change to the rule or pass bar must be dated below; results under the old plan remain reportable.

| | |
|---|---|
| **Experiment** | `2026-12-04-capped-delta-tilt` |
| **Topic** | Deep_Hedging |
| **Owner** | Zach Glazer |
| **Status** | planned; implementation and registered trials pending |
| **Started** | 2026-12-04 |

## Hypothesis

Adding a fixed +10-share tilt to the delta-neutral hedge target only while short puts are open will improve net P&L and daily Sharpe versus the matched fully hedged book, at both 1x and 2x spreads, over 2014-06-02 through 2024-12-31 and each chronological half. It must also keep daily loss-tail ES within 1.10 times baseline and lose no more than $500 relative to baseline in either specified stress event.

This tests a bounded directional exposure, not a learned hedge policy. The cap is a fixed number of additional target shares for the entire book; it never scales with contracts, delta, or account equity.

## Why it matters for the desk

A small positive residual delta may retain some equity premium and reduce the need to sell shares against short puts. Measure hedge costs separately: a directional P&L gain alone does not establish cheaper hedging.

The current five-contract book loses money in development, so an improvement over baseline is a research result rather than evidence that the strategy is ready to trade. Prior partial hedges exposed the desk to a concentrated loss on a 41-contract put; a fixed share cap addresses the position-size scaling that made that exposure large.

## Data

- **Development:** 2014-06-02 through 2024-12-31, using the same option, SPY, dividend, signal, and fill inputs as the five-contract baseline described in [literature.md](literature.md).
- **Chronological halves:** 2014-06-02 through 2019-12-31 and 2020-01-01 through 2024-12-31. Slice daily P&L from each continuous full-window run, retaining positions across the split.
- **Untouched hold-out:** 2025-01-01 through 2026-07-10. Do not load, inspect, select rules on, or run this experiment against that interval. This card authorizes development runs only, including no separate 2025 test.
- The supplied notes do not identify exact data files or vendor versions. Before running, record their provenance, snapshot identifiers, code revision, and effective configuration in the trial metadata. No new data source is assumed here.

## Method

### Matched baseline

Reproduce the book documented at commit `b5d7814`: short puts above +2 VRP, long calls below -5, otherwise flat; five contracts per position; delta hedge at 10:15 with a 10-share minimum adjustment. Retain the existing exits: 7 DTE, stops, 50% profit-take, signal flip, or three flat days. Stops and profit-takes include hedge P&L.

Run the baseline and every variant at both 1x and 2x spreads. These are spread-cost assumptions, not position-size multipliers. Use identical inputs, initial capital, signals, sizing, and accounting conventions within each comparison. Disable other research hedge modifications so the only intended rule change is the capped tilt.

The documented full-window baseline aggregates are:

| Spread assumption | Net P&L | Sharpe | Max drawdown | Daily ES 5% | Round trips |
|---|---:|---:|---:|---:|---:|
| 1x | -$6,333 | -0.22 | $13,736 | -$479 | 131 |
| 2x | -$16,645 | -0.55 | $18,103 | -$519 | 131 |

Reconcile the rerun with these aggregates at their displayed precision before interpreting results. Resolve any discrepancy without tuning the tilt. Older one-contract registry baselines are not comparable.

### Predeclared variants

| Number | Role | Additional SPY target | Eligibility |
|---|---|---:|---|
| 1 | Primary | +10 shares, cap 10 | Short puts open only |
| 2 | Sizing sensitivity | +5 shares, cap 5 | Short puts open only |
| 3 | Book-eligibility sensitivity | +10 shares, cap 10 | Any option position open, including long calls |

At each scheduled hedge, set `share_target = delta_neutral_share_target + tilt`, where `tilt` is the fixed eligible amount above and zero otherwise. Apply the cap once to the aggregate book, never per position. A positive tilt means holding more SPY shares, or shorting fewer, than the delta-neutral target. Do not introduce a short tilt, stress switch, trend filter, or fitted hedge ratio.

Keep the existing 10-share adjustment threshold and scheduled execution convention. The cap bounds the added target, not total hedge inventory or realized residual delta: the existing adjustment band, rounding, and market moves can leave actual exposure away from that target. Record target and realized residual exposure so this distinction is measurable. Remove the tilt when eligibility ends at the next normal hedge or liquidation; close hedge inventory when the book is flat under the baseline convention.

Implement this as a new research-only setting, off by default; the notes state that existing ratio-based flags do not implement a fixed share cap. Rerun the full engine for each variant so hedge P&L can change stops, profit-takes, subsequent trades, and costs. Do not reuse baseline exits or treat an additive share overlay as the final test.

### Execution and evaluation

- Use baseline option fills and costs at the corresponding spread assumption. For SPY, include $0.005 commission per share, the $1 minimum per executed order, and the applicable half-spread, consistently with the baseline engine. Include dividends and all existing financing or borrow conventions. Net hedge adjustments into actual orders before charging costs.
- Evaluate deterministic rules over the continuous development window. There is no training, parameter fitting, rolling optimization, or walk-forward selection, so train windows and embargoes are not applicable. The two halves are stability checks, not independent unseen validation.
- Use only information available at each hedge decision. Keep the existing treatment of overnight exposure and corporate actions identical across runs.
- Register every run, including failures and reruns. The initial comparison comprises eight runs: one baseline and three variants at each of two spread assumptions. Report any additional implementation or reconciliation trials and why they were necessary.

## Metric and pass bar

Use the engine's baseline daily P&L, return, and Sharpe conventions, including flat days, unchanged for every comparison. Calculate ES 5% as mean daily P&L in the worst 5% of days, using one fixed tail-selection convention across runs. Compare absolute ES magnitudes. Event P&L is the sum of daily net P&L over the stated dates, including hedge and option P&L and costs.

**Variant 1 passes only if all checks below hold at both 1x and 2x spreads:**

1. **Improvement:** net P&L and daily Sharpe are both strictly higher than the matched baseline over the full window and in each chronological half.
2. **Tail guard:** `abs(ES_5_variant) <= 1.10 * abs(ES_5_baseline)` over the full window and separately in each half, always using the baseline from the same interval and spread assumption.
3. **Event floor:** incremental net P&L versus baseline is at least **-$500 in each event**, assessed separately: 2020-02-01 through 2020-04-30 and 2022-01-01 through 2022-12-31. These cover the crash and the baseline's worst calendar year. The $500 allowance is a predeclared research risk budget of roughly one baseline daily ES loss; an event cannot borrow gains from the other event or the rest of the sample.

Report the same checks for variants 2 and 3 as sensitivities. A sensitivity passing does not rescue a failed primary hypothesis or become a newly selected winner under this card.

Also report absolute net P&L, Sharpe, maximum drawdown, daily ES, turnover, commissions and spread costs, option versus hedge P&L, exposure by book state, round trips, and exit counts by reason. Attribute changes to costs, directional exposure, and changed exits where the engine supports it. Do not describe higher combined P&L as a reduction in hedging costs unless the cost measurements support that claim.

## Prior evidence and in-sample limitation

The idea comes from the 2026-12-03 offline screen documented in [literature.md](literature.md). It tried **40 combinations** on this same development window, without registering a trial, and held extra SPY shares between baseline hedge times while retaining baseline exits. Its +10-share short-book overlay added $4,083 net at 1x spreads, with an ES ratio of 1.05, but combined Sharpe remained negative at -0.075. A constant +25-share short-book tilt reached an ES ratio of 1.16.

That screen already influenced the choice of primary rule and cap. Neither the full-window results nor the half-window checks here constitute out-of-sample confirmation, and this card cannot retroactively preregister the screen. Earlier synthetic band studies and the failed partial-hedge, VRP-hedge, and learned-ratio experiments motivate the cap and tail guard; they do not establish performance on this book. The full-engine rerun tests whether the apparent benefit survives changed exits and actual order costs.

## If it passes

Have the analyst complete [summary.md](summary.md) with aggregate results, trial count, and limitations. Review the full-engine exposure, cost, and exit attribution before deciding on a separate validation plan. Any later hold-out evaluation requires its own frozen protocol before that data is accessed. Keep the setting off in live and paper configurations pending that decision; this development result alone does not authorize promotion.

If the primary fails, record the failed checks and archive it or propose a separately dated follow-up. Do not tune the cap or event floor against these results and relabel the original hypothesis as passed.

## Changes

- 2026-12-04: Replaced the placeholder card with this development-only plan using the supplied background notes. Reserved 2025-01-01 through 2026-07-10 as untouched hold-out, replacing the placeholder's proposed 2025 testing. Fixed the primary, two sensitivities, matched comparisons, and pass criteria before any registered trial; the earlier offline screen remains explicitly in-sample.
