# Summary: 2026-11-18-delta-band-width

> Synthetic data only: no R2 or WRDS data was used.

**Owner:** Zach Glazer · **Date finished:** 2026-11-18 · **Verdict:** failed

## Result
The card's bar calls a width "too much" if either of two things happens:
- its 5% ES is more than 1.10× the zero-band (`neutral0`) ES, or
- its Sharpe per trade is below `neutral0`'s.

Read literally, every width above 0 is "too much", because Sharpe per trade falls from the very first step. That fails the hypothesis's first stage ("first cuts costs without hurting risk"). The ES limit on its own allows widths up to 10 shares.

Short straddle (one contract, 100 shares), symmetric band `sym`, world A (drift + leverage), 40,000 paths:

| Width (shares) | Mean net P&L | Sharpe / trade | ES 5% vs zero band | Costs | Hedge orders |
|---|---|---|---|---|---|
| 0 | $247 | 0.485 | 1.00 | $24.8 | 20.4 |
| 5 | $249 | 0.481 | 1.01 | $21.3 | 17.2 |
| **10** | **$250** | **0.468** | **1.05** | **$19.3** | **15.3** |
| 20 | $250 | 0.431 | 1.18 | $16.5 | 12.7 |
| 40 | $247 | 0.349 | 1.58 | $13.1 | 9.6 |
| 100 | $230 | 0.202 | 3.08 | $8.8 | 5.8 |
| 150 | $217 | 0.151 | 4.19 | $6.6 | 3.8 |

World B (the zero-drift control) agrees within 0.02 on the ES ratio up to 20 shares: 1.06 at 10, 1.20 at 20.

**The workable width is 10 shares per straddle.** It is the largest width inside the ES limit in both worlds.
- It cuts hedge costs by 22% and orders by 25%.
- It costs 0.017 of Sharpe per trade (3.5%), the price of the "OR Sharpe" condition.
- From 20 shares the tail breaks (1.18 or more) and mean P&L stops rising.

**Tilt value by width** (`regime` minus `sym` at the same width, short book):
- In world A the edge grows with width, from +$6.4 at 5 shares to +$106 at 150 shares. Every 95% interval is above 0.
- Its ES ratio against `sym` is 1.02 at 5, 1.07 at 10, and 1.21 at 20, so it breaks the 1.10 limit from 20 shares.
- In world B every interval includes 0, so the edge is the planted drift, not a cost artifact.
- Against the zero band (not `sym`), the `regime` shape is already at 1.13 at 10 shares. Only 5 shares (1.03) stays inside 1.10.

## Trials
One logged run (`20261118-122511`): 3 worlds × 2 sides × 3 shapes × 8 widths on the same 40,000 paths and seed as `2026-11-18-delta-tilt-band`. The pass bar was not changed.

## What surprised you
- **The band never improved Sharpe in this model**, even at 5 shares. Costs here are small next to the straddle's P&L spread ($25 of costs against a $509 SD), so skipping hedges adds more variance than it saves in fees. The desk's real-data `2026-10-16-hedge-band` result (10 shares beat 1 share) shows that real spreads and minimum fees make the band more valuable than this model does.
- **A wider band does not make the tilt easier to detect.** Trades needed for t = 2 stay at about 375 to 470 at every width, because the noise grows with the edge.
- **On the long side the regime tilt barely moves the tail:** its ES ratio against `sym` is at most 1.04 up to 60 shares. The tilt's tail risk is a short-book question.

## Caveats
- **This is a synthetic world:** regime-switching Heston, 21-day straddle, daily hedging, IV tied to instantaneous variance, no jumps, no pin risk. Real crashes are jumpier, so the real tail cost of a wide band is probably larger.
- **Widths are per one 100-share straddle.** The live book is 5 contracts of a single put, so do not carry "10 shares" over directly. Scale it to the book's dollar delta (P&L per 1% SPY move).
- **Sharpe per trade is the only Sharpe measure here**, and the differences at 5 to 10 shares are small next to sampling noise.

## Next step
- Use 0, 5, 10 and 20 shares as the width grid in the real-data tilt test, with 20 as the expected breaking point.
- Size the tilt as dollar delta with a hard cap, starting no larger than a 10-share-per-contract equivalent.
- Archive the width question itself: the live 10-share band already sits at the edge this study finds.
