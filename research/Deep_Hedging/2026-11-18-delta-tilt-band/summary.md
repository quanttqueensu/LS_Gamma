# Summary: 2026-11-18-delta-tilt-band

> Synthetic data only: no R2 or WRDS data was used.

**Owner:** Zach Glazer · **Date finished:** 2026-11-18 · **Verdict:** passed (synthetic only)

## Result
All three bars pass, but the effect is small and the tail bar is close.

| Check (short straddle, `regime_rv` vs `sym_band`) | Result | Bar | |
|---|---|---|---|
| World A: mean net P&L difference, paired | +$13.1 (95% CI $11.8 to $14.3) | CI above 0 | pass |
| World A: \|ES 5%\| ratio | 1.07 | ≤ 1.10 | pass |
| World B (zero drift): difference | −$0.2 (CI −$1.4 to +$1.0) | CI not above 0 | pass |

The regime band was [0, +10] shares when calm and [−10, 0] in stress, against a symmetric [−5, +5]. Mean net P&L was about $250 a trade with an SD of about $550, so +$13 is about 5% of P&L. Sharpe per trade moves only from 0.468 to 0.479.

Reference policies (world A, short):
- **Perfect detector (`regime_oracle`):** +$21.2, ES ratio 1.06. The 10-day realised-vol detector agrees with the true regime on 78% of days and captures about 62% of the oracle's gain.
- **Static tilt up (`tilt_up`):** +$13.6, but ES ratio 1.18, which **fails** the tail bar. A tilt without a stress switch takes too much tail.
- **Static tilt down (`tilt_down`):** −$14.3.
- **Hedge to zero every day (`neutral0`):** −$2.9 against the band.

## Trials
One logged run (`20261118-120308`, 40,000 paths per world). A 3,000-path smoke test came first and was not logged. The pass bar was not changed.

## What surprised you
- **Detectability is the real problem.**
  - At this effect size, t = 2 needs about 380 independent 21-day trades, which is about 32 years.
  - With a perfect detector it needs about 147 trades, about 12 years.
  - R2 covers about 12 years, so a real-data test can check the mechanism (fees, tail, sign) but cannot prove the P&L effect.
- **The long side behaves the same as the short side** (+$13.2, ES ratio 1.01).
- **The leverage effect did not show up.** In world B the P&L slope across band centres from −20 to +20 is within noise. Hull and White's case for running shorts slightly below zero is untested here, not refuted.

## Caveats
- **The edge was put in by construction:** +12% drift in calm, −10% in stress. This shows the mechanism and its size, not that real SPY regime drift can be exploited.
- **The model is simplified:** a 15% VRP is assumed, hedging is daily only, there are no jumps, and IV is tied to instantaneous variance.
- **Band widths are per one 100-share straddle.**

## Next step
Real-data test on the R2 development window through `/research-for-analysts`:
- Compare a capped positive tilt (in dollar delta) with a stress switch against the live 10-share band.
- Build on `2026-11-02-partial-hedge`, which in effect ran an uncapped version of this tilt and failed on drawdown.
- Make the pass bar about tail and fees at 1× and 2× spreads, not P&L significance.
