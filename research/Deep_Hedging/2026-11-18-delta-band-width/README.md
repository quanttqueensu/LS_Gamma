# Hypothesis: there is a band width beyond which a net-delta band stops paying (and where it is)

| | |
|---|---|
| **Experiment** | `2026-11-18-delta-band-width` (config: `configs/experiments/2026-11-18-delta-band-width.toml`) |
| **Topic** | Deep_Hedging |
| **Owner** | Zach Glazer (zg-branch) |
| **Status** | failed (synthetic only): no width above 0 keeps `neutral0`'s Sharpe; the ES limit alone allows up to 10 shares |
| **Started** | 2026-11-18 |

Follow-up to `2026-11-18-delta-tilt-band` (which only tried width 10). Same synthetic worlds, same costs, same seed; only the band width changes.

## Hypothesis
Widening the net-delta band from 0 to 150 shares first cuts costs without hurting risk, then raises tail loss and P&L spread faster than it adds mean P&L. The best width is the largest one whose 5% ES is within 10% of the zero-band (`neutral0`) ES.

## Method
- Widths w in {0, 5, 10, 20, 40, 60, 100, 150} shares. Three band shapes at each width: `sym` [-w/2, +w/2], `up` [0, +w], `regime` ([0, +w] when the 10-day vol detector says calm, [-w, 0] when stress).
- One 100-share straddle, short (primary) and long, 21 days, daily hedge, trade to the nearest band edge. Costs as live. Worlds A (drift + leverage), B (zero-drift control), C (drift, no leverage). 40,000 paths per world.
- Scale reference: one straddle moves about 3 to 4 shares of delta per $1 of SPY, so a typical 1-day move of about $5 is about 17 shares.

## Metric and bar (short straddle, world A unless stated)
- **Too much:** |ES 5%| > 1.10 x |ES 5%| of `neutral0`, OR Sharpe per trade below `neutral0`'s.
- **Good range:** the widths that are not "too much" in world A AND in world B (the control), for the `sym` shape. Report the Sharpe-maximising width among them.
- **Tilt value by width:** `regime` minus `sym` at the same width, paired by path; report where its 95% interval stops being above 0 in world A or its ES breaks the 1.10 limit.
- Sensitivity only: long side, world C.

## If it passes
The good range goes into the real-data tilt/band test as the grid to try. It is not a live setting by itself.

## Changes
- (dated notes)
- 2026-11-18: run once. Bar unchanged. Short book, sym band, ES vs zero-band: w=5 1.01, 10 1.05, 20 1.18, 40 1.58, 100 3.08, 150 4.19 (world B within 0.02 of world A). Sharpe per trade is highest at w=0 (0.49) and falls to 0.15 at w=150, so read literally no w>0 clears the Sharpe condition; w<=10 gives up at most 0.02. Regime-minus-sym edge in world A grows from +$6.4 (w=5) to +$106 (w=150) but its ES ratio vs sym breaks 1.10 from w=20; in world B its interval includes 0 at every width. Trades for t=2 stay about 375 to 470 at every width, so a wider band does not make the edge easier to detect.
- 2026-12-02: verdict confirmed as failed against the bar as written (the Sharpe condition rules out every width above 0). Workable width from the ES limit: 10 shares per straddle; 20 breaks it. See `summary.md`. Bar unchanged.
