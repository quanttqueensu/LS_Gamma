# Deep Hedging

**Question for the desk:** can a hedging policy learned with reinforcement learning beat the live daily delta hedge on scalping P&L after costs, without drifting into directional bets?

## Who's working on it
| Name | GitHub | Role | Since |
|---|---|---|---|
| TBD | | | |

## Background reading
- Onboarding: Lessons 5 and 10 (`docs/education/`)
- Reports: [Deep hedging as the gamma scalping P&L driver](../strategy_research/2026-09-27-deep-hedging-as-gamma-scalping-pnl-driver.pdf) · [Leverage effect and the desk](../strategy_research/2026-09-27-leverage-effect-and-the-ls-gamma-desk.pdf)
- Papers in `docs/papers/`:
  - `Deep-Hedging.pdf` (the original framework)
  - `Deep-Hedging-of-Derivatives-Using-Reinforcement-Learning.pdf`
  - `Deep-Hedging-with-Options-Using-the-Implied-Volatility-Surface.pdf`
  - `Application-of-Deep-Reinforcement-Learning-to-At-the-Money-S&P-500-Options-Hedging.pdf`
  - `Is-the-Difference-between-Deep-Hedging-and-Delta-Hedging-a-Statistical-Arbitrage?.pdf`
  - `Hedging-with-Linear-Regressions-and-Neural-Networks.pdf` (the simple baseline to beat)
  - `When-You-Hedge-Discretely-Optimization-of-Sharpe-Ratio-for-Delta-Hedging-Strategy-under-Discrete-Hedging-and-Transaction-Costs.pdf`

## Code
Live hedgers are in `src/lsgamma/core/Algos/Hedging/`. A new hedger exposes `target_shares(ib)`, and `portfolio.rebalance()` trades the difference. The baseline is `delta_hedge.py`.

## Experiments
| Date | Hypothesis | Owner | Status | Summary |
|---|---|---|---|---|
| 2026-10-16 | [A 10-share hedge band beats hedging every share](2026-10-16-hedge-band/README.md) | Gabe Soler (PM) | passed (in-sample; hold-out not run) | [summary](2026-10-16-hedge-band/summary.md) · [report](2026-10-16-hedge-band/2026-10-16-hedge-band.pdf) |
| 2026-10-16 | [Short-only plus the 10-share hedge band beats short-only alone](2026-10-16-short-only-band10/README.md) | Gabe Soler (PM) | passed (in-sample; hold-out not run) | [summary](2026-10-16-short-only-band10/summary.md) · [report](2026-10-16-short-only-band10/2026-10-16-short-only-band10.pdf) |
| 2026-11-02 | [Leaving puts unhedged when VRP is high beats always hedging, at a better Sharpe](2026-11-02-vrp-hedge/README.md) | Gabe Soler (PM) | failed (P&L $114k vs $121k at 1x; Sharpe 0.51 vs 0.52) | [summary](2026-11-02-vrp-hedge/summary.md) · [report](2026-11-02-vrp-hedge/2026-11-02-vrp-hedge.pdf) |
| 2026-11-02 | [Hedging half the delta of high-VRP puts, at full size, beats always hedging](2026-11-02-partial-hedge/README.md) | Gabe Soler (PM) | failed (P&L $143k vs $121k but drawdown $98k > $87.5k; Sharpe 0.50) | [summary](2026-11-02-partial-hedge/summary.md) · [report](2026-11-02-partial-hedge/2026-11-02-partial-hedge.pdf) |
| 2026-11-02 | [A minimum-variance (vega-adjusted) hedge cuts the put book's tail without costing P&L](2026-11-02-mv-hedge/README.md) | Gabe Soler (PM) | failed (P&L $104k vs $121k; drawdown $41k vs $70k) | [summary](2026-11-02-mv-hedge/summary.md) · [report](2026-11-02-mv-hedge/2026-11-02-mv-hedge.pdf) |
| 2026-11-11 | [Widening the long-call hedge band in a trend beats re-hedging every share](2026-11-11-trend-long-band/README.md) | Gabe Soler (PM) | failed (P&L −$2,177 vs −$2,060 at 1x; lower in both halves) | [summary](2026-11-11-trend-long-band/summary.md) · [report](2026-11-11-trend-long-band/2026-11-11-trend-long-band.pdf) |
| 2026-11-18 | [A regime-gated net-delta band slightly above zero beats a symmetric band (synthetic)](2026-11-18-delta-tilt-band/README.md) | Zach Glazer | passed (synthetic only; real-data test not run) | [summary](2026-11-18-delta-tilt-band/summary.md) · [literature note](2026-11-18-delta-tilt-band/literature.md) |
| 2026-11-18 | [How wide can the net-delta band get before it stops paying (synthetic)](2026-11-18-delta-band-width/README.md) | Zach Glazer | failed (synthetic only; ES limit allows 10 shares, Sharpe falls at every width) | [summary](2026-11-18-delta-band-width/summary.md) |
| 2026-11-18 | [Hull-White minimum-variance delta: estimator recovers a planted adjustment (synthetic validation)](2026-11-18-min-var-delta/README.md) | Zach Glazer | passed (synthetic only; real-data mode not run) | [summary](2026-11-18-min-var-delta/summary.md) |
