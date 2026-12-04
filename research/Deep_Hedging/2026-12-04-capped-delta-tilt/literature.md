# Background notes for Zach Glazer

Facts gathered for writing this card. These are reference notes, not the card. Every number is an aggregate; there are no per-trade rows.

## The book being tested (current `configs/paper.toml`, commit b5d7814)
- The VRP band: short put above +2 VRP, long call below −5, else flat.
- 5 contracts per position, delta hedged to 0 at 10:15 with a 10-share band (`[hedge] min_shares = 10`).
- Exits: 7 DTE, stops, 50% profit-take, signal flip, or 3 flat days. The stop and the profit-take include hedge P&L (see the mv-hedge note below).
- **Baseline on this config, development window 2014-06-02 to 2024-12-31:**

  | Spreads | Net P&L | Sharpe | Max drawdown | ES 5% (daily) | Round trips |
  |---|---|---|---|---|---|
  | 1x | −$6,333 | −0.22 | $13,736 | −$479 | 131 |
  | 2x | −$16,645 | −0.55 | $18,103 | −$519 | 131 |

  - Short puts: 101 round trips, +$2,282 net.
  - Long calls: 30 round trips, −$8,974 net.
  - Worst year: 2022 (−$10,650).
  - The desk registry's older "baseline" rows (−$2,060 at 1x) are the 1-contract book from before 498ce87 and 135c384. They are not comparable.

## Research-only flags already in `src/lsgamma/backtest/engine.py`
| Flag (`[backtest]`) | What it does |
|---|---|
| `vrp_hedge_cut`, `vrp_hedge_ratio` | Hedge only `ratio` × delta for positions entered above a VRP cut. This is an uncapped tilt that scales with position size. |
| `vrp_unhedge` | No hedge at all above a VRP cut. |
| `mv_hedge` | Adds k × vega × spot-vol beta / S shares (a Hull-White-style term). |
| `long_hedge_band` | A separate hedge band for long gamma in a trend. |
| `ww_band` | Hedge band k × sqrt(book gamma). |

No existing flag adds a fixed, capped number of shares. A capped tilt would be a new flag, off by default.

## Prior evidence
- **2026-11-18-delta-tilt-band** (synthetic, Zach Glazer): passed.
  - Regime band versus a symmetric band gave +$13.1 a trade (95% CI $11.8 to $14.3), with an ES ratio of 1.07.
  - A static tilt up (no stress switch) gave an ES ratio of 1.18, which failed.
  - About 380 trades are needed for t = 2.
- **2026-11-18-delta-band-width** (synthetic): failed as written. The ES limit allows up to 10 shares per 100-share straddle; at 20 shares the ratio is 1.18.
- **2026-11-02-partial-hedge** (R2, Gabe Soler): failed, on the stress-sized put book.
  - `half2` made +$21k but failed on Sharpe and drawdown.
  - One 41-contract put entered on 2020-03-02 decided it, losing $25.5k more than the fully hedged version.
  - Sensitivities `none2` and `half1` cleared every check.
  - The delta of partly hedged puts earned 30% a year per dollar held, against 7% for fully hedged ones.
- **2026-11-02-mv-hedge** (R2, Gabe Soler): failed on P&L ($104k against $121k), though drawdown fell from $70k to $41k.
  - Extra hedge shares changed the exits: more profit-takes, fewer stops. A tilt changes exits too.
- **2026-11-02-vrp-hedge** (R2): failed.
- **2026-11-17-deep-hedger(-v2)** (Ben Gorenc, on `origin/Ben-Branch`, not merged): failed.
  - A learned hedge ratio bounded to 0.8 to 1.2× delta did worse than plain delta on the put20 book.

## Offline screen on the baseline run (2026-12-03, not a registry trial)
- **Method:** extra SPY shares held from 10:15 to the next 10:15 while the book is open, with costs at $0.005 commission per share, the half-spread and the $1 order minimum.
- **Limit:** it ignores how a tilt would change exits. It reproduces the baseline's P&L, Sharpe, drawdown and ES exactly with no tilt.

SPY move per share held, by book state, 2014-06 to 2024-12, dividends included:

| Book state | Share of days | $ per share per day | t |
|---|---|---|---|
| Short put open | 27% | +0.59 | 3.5 |
| Long call open | 6% | −0.37 | −0.9 |
| Flat | 67% | +0.06 | 0.8 |

Tilts within ES ≤ 1.10 × baseline (1x; the 2x numbers are almost the same):

| Tilt | Extra net P&L | Combined Sharpe | ES ratio | Feb–Apr 2020 | 2022 |
|---|---|---|---|---|---|
| +10 shares, short book only | +$4,083 | −0.075 | 1.05 | −$23 | +$761 |
| +10 shares, whenever open | +$3,509 | −0.095 | 1.05 | −$540 | +$226 |
| +25 shares, trend + contango + RV10 < 15 | +$1,966 | −0.144 | 1.07 | −$276 | −$604 |

- At 25 shares the constant short-book tilt has an ES ratio of 1.16; at 50 shares (all days) it is 1.42.
- Rules that went short delta in stress lost at every cap.
- The screen tried 40 combinations (5 rules × 2 books × 4 caps) on 2014 to 2024. That is in-sample, on the same window this card would use.

## Desk requirements for the card (from `card_check.md`)
- Development window only. 2025-01-01 to 2026-07-10 stays untouched.
- One primary variant and at most two sensitivities, each with a number. Every variant runs at 1x and 2x.
- P&L or Sharpe gains must hold over the full window and in each half (2014-06 to 2019-12, 2020-01 to 2024-12).
- A tail guard (|ES 5%| ≤ 1.10× the comparison) and an event floor with a reason.
- An in-sample note naming where the idea came from.
