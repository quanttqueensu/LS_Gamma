# Literature note: can net delta sit in a range slightly above zero?

> Background notes for Zach Glazer, not a desk summary. Sources marked **[checked]** were read as abstracts or search summaries only; none of the external papers was read in full. Check each before quoting a number. The desk summary (`summary.md`) is for Zach to write.

## Short answer
- **A range instead of a point: yes, strongly supported.** Hedging only when delta leaves a band is the standard result under transaction costs. Whalley and Wilmott (1997, EJAM 1999) derive a no-trade band around the Black-Scholes delta whose half-width scales with the cost rate to the power 1/3 **[checked]**. Zakamouline (2005, EFMA) gives closer approximations of the band edges **[checked]**. Sepp (2013, `docs/papers/When-You-Hedge...pdf`) tests price- and delta-based bands (formulas 3.5 and 3.7) for Sharpe under discrete hedging and costs **[in repo, cited from its text]**. Learned versions: Imaki et al. 2021, "No-Transaction Band Network" (arXiv 2103.01775) and Arzel and Lehdili 2026 (arXiv 2603.29994) output the band edges as the policy **[checked]**. The desk's own `2026-10-16-hedge-band` result (10 shares beat 1 share in-sample) is the same idea.
- **A range whose centre is deliberately above zero: no direct research found.** A search for a directional tilt on top of a band or deep-hedging policy found nothing **[checked]**. What exists is indirect:
  - **Pushes the centre down for short-vol books.** Hull and White (2017, JBF 82, 180-190): with negative spot-vol correlation, the variance-minimising delta is below the Black-Scholes delta for equity calls, so a dealer short options should hold fewer shares than BS delta, i.e. net delta slightly negative **[checked]**. Short gamma is short vega, so for the desk's shorts this points the opposite way from a drift tilt. For longs it points up.
  - **Pushes the centre up.** The equity risk premium itself. This is a market view, not a hedging result, and is a small effect (see below).
  - **Delta-hedged P&L is not zero-mean.** Bakshi and Kapadia (2003, RFS 16, 527-566): delta-hedged index option gains are negative on average because of a negative volatility risk premium, larger when vol is high **[checked]**. This is the VRP the desk's short side harvests, and it is a vega effect, not a delta-tilt effect.
  - **Learned hedges behave like small bets.** Deep hedging can differ from delta hedging by an implicit statistical-arbitrage trade (Horikawa and Nakagawa, via a 2026 arXiv paper, 2607.25258) **[secondary]**. This supports using RL to choose the tilt, and also warns that a learned tilt is a directional bet that needs its own risk limit.
- **Regime detection:** the repo's regime papers (`Downside-Risk-Reduction-Using-Regime-Switching-Signals...`, `Learning-Hidden-Markov-Models-with-Persistent-States...`, `Clustering-Market-Regimes-Using-the-Wasserstein-Distance`, `Improving-S&P-500-Volatility-Forecasting-through-Regime-Switching-Methods`) are about forecasting vol or de-risking equity. **I did not read them for this note.** Nothing I found uses regimes to set a delta tilt.

## The PV01 analogy
Delta is the equity analogue of PV01 or DV01 in rates: first-order sensitivity to the risk factor. Rates desks run a limit range on PV01 around a target rather than a flat zero, and re-hedge when the limit is breached. That is industry practice, not a paper, but it matches the band result above: the band is the desk's delta limit, and the open question is where its centre sits.

## What this repo's synthetic test adds (experiment `2026-11-18-delta-tilt-band`, trial 1)
Synthetic regime-switching Heston, 40,000 paths, one straddle, costs as live. Details and the pass bar are on the card.
- **Mechanism works where it is built in.** In the drift world, `regime_rv` ([0,+10] when calm, [-10,0] when stressed) beat a symmetric [-5,+5] band by about $13 per trade (95% interval $11.8 to $14.3) against a mean net P&L of about $250 and a standard deviation of about $550. Zero-drift control: -$0.2 (interval -$1.5 to +$1.0), so it is not a cost artifact.
- **It is small and it is not free.** Sharpe per trade barely moves (0.468 to 0.479 in world A). A static tilt up raises tail loss by about 18% (fails the 1.10 tail bar); the regime rule is at 1.07, close to the limit.
- **Detectability is the real problem.** At the primary effect size, a t-stat of 2 needs about 380 independent 21-day trades (about 32 years at one trade per period). With a perfect regime detector, about 12 years. The R2 window is 12 years. A real-data backtest cannot confirm this size of effect, so any real-data test needs a pass bar on mechanism (fees, tail) rather than on P&L significance.
- **The leverage effect did not show up** in the synthetic sweep: in the zero-drift world the P&L slope across band centres is within noise ($265 at -20 to $258 at +20 for shorts). Hull and White's effect may be too small at this book size and 21-day horizon, or my simplified model understates it. Treat as untested, not refuted.
- **Detector:** the rolling 10-day vol rule agrees with the true regime 78% of days and captures about 62% of the oracle gain ($13.1 of $21.2).

## Limits of this evidence
- The edge is put in by construction (calm drift +12%, stress -10%). The test shows the mechanism and the size, not that the real SPY regime drift is exploitable. The VRP is also assumed at 15%.
- Daily hedging only; no intraday, no pin risk, no assignment, and IV is a function of instantaneous variance rather than an independent surface.
- One trial was run on the real 40,000 paths; a 3,000-path smoke test came first (not logged).

## Suggested next steps
1. Add a `tilt` option (band centre) next to `[hedge] min_shares` in `portfolio.rebalance()` and `lsgamma.backtest.engine.hedge`. Run the static and VIX-regime-gated tilt on R2 as a mechanism check (tail and fees), not a significance test.
2. Read the Hull-White paper in full and compute the minimum-variance delta on R2 data, since that effect is testable with real surfaces without needing 30 years.
3. RL/LLM version: give a band-network policy the regime state and let it output the band centre inside a hard limit of about +/-10 shares. Compare with the rule above. Only after step 1.
