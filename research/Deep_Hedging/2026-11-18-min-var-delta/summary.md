# Summary: 2026-11-18-min-var-delta

> Synthetic data only: no R2 or WRDS data was used.

**Owner:** Zach Glazer · **Date finished:** 2026-11-18 · **Verdict:** passed (synthetic validation only)

## Result
The Hull-White estimator recovers a planted adjustment, and finds nothing when none is planted. All four bars pass.

| Check | Result | Bar | |
|---|---|---|---|
| Planted: a, b, c | −0.262, 0.114, 0.036 (planted −0.25, 0.10, 0.05) | 95% CI covers planted | pass |
| Planted: out-of-sample gain | positive in 18 of 19 blocks (95%); median 21.0%, ATM 23.1% | ≥ 90% of blocks | pass |
| Null: a, b, c | −0.008, −0.010, 0.009 | 95% CI covers 0 | pass |
| Null: median out-of-sample gain | +0.04% | within ±0.5% | pass |

- **Gain** is the cut in hedge-error variance from using delta_MV instead of the Black-Scholes delta (fit on 252 days, hedge the next 63).
- **Desk read-out** (planted world): minimum-variance hedging of a short 1-contract ATM 30-day straddle holds a net delta of −15.5 shares (the true value is −14.8). In the null world it holds −0.8 shares.

## Trials
One logged run (`20261118-145127`, seed 20261118, 1,500 days). Two checks were not logged:
- An 800-day smoke test before the run. It found a sign error in this experiment's own desk read-out and a strike grid too sparse for the blocks. Both were fixed before the logged run and are recorded in the card's Changes.
- A loader check: the planted panel was written out in the `chain.parquet` schema and read back, recovering −0.256, 0.103 and 0.051.

The pass bar was not changed.

## What surprised you
- **One block was negative, and its gain was large:** −16.8% in the planted world. Out-of-sample gains vary a lot block to block (SD 13 points around a 21% median). A real-data result will need many blocks before its sign means anything.
- **The read-out is bigger than the live band.** The planted world's net-delta target (−15 shares on one straddle) is larger than the live 10-share band. If R2 shows a similar size, the leverage effect would matter for where a band's centre sits on the short side.

## Caveats
- This only validates the machinery.
- The planted coefficients and the GBM spot path are made up. Real IV changes have jumps and term-structure moves this panel lacks.
- Gabe's `2026-11-02-mv-hedge` already ran a minimum-variance hedge on R2 and failed: P&L $104k vs $121k, though drawdown fell from $70k to $41k. Real-data mode here should be read against that result.

## Next step
Run real-data mode on the R2 development window: coefficients by year, out-of-sample gain, and the straddle net-delta target. Use it to fix the sign of the tilt for shorts and longs before the capped-tilt card.
