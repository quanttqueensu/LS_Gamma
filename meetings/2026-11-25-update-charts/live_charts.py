import json, sys
from pathlib import Path
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
import matplotlib.patheffects as pe

OUT = Path(sys.argv[1])
NAVY, BLUE, MID, PANEL, GREY, INK, GRID = "#0f2547", "#295caa", "#8aa8d8", "#f2f5fa", "#696969", "#101213", "#e6e8eb"
plt.rcParams.update({"font.family": "Arial", "font.size": 12, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.spines.left": False, "axes.edgecolor": "#bfc2c5", "xtick.color": GREY, "ytick.color": GREY,
                     "axes.labelcolor": GREY, "axes.titlesize": 17, "axes.titleweight": "bold", "axes.titlecolor": INK,
                     "axes.titlelocation": "left", "axes.titlepad": 26})
D = json.loads(Path("research/desk.json").read_text())
S = json.loads(Path("research/shadow.json").read_text())
money = lambda v: f"{'−' if v < 0 else '+' if v > 0 else ''}${abs(v):,.0f}"


def frame(title, sub):
    fig, ax = plt.subplots(figsize=(11, 5.6), dpi=200)
    ax.set_title(title)
    ax.text(0, 1.02, sub, transform=ax.transAxes, color=GREY, fontsize=11)
    ax.grid(axis="y", color=GRID, lw=1); ax.set_axisbelow(True)
    ax.tick_params(length=0)
    return fig, ax


def dates(ax):
    ax.xaxis.set_major_locator(mdates.WeekdayLocator(byweekday=0, interval=1))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%b %-d"))


def save(fig, name):
    fig.tight_layout(); fig.savefig(OUT / name, facecolor="white"); plt.close(fig)


def signals():
    s = pd.DataFrame(D["signals"]); s["date"] = pd.to_datetime(s["date"]); v = s["vrp"] * 100
    hi, lo = D["rules"]["short_band"] * 100, D["rules"]["long_band"] * 100
    fig, ax = frame("Signal history: VRP vs the trading bands",
                    f"Implied vol minus GARCH RV forecast, vol points · {len(s)} runner days, "
                    f"{s.date.min():%b %-d} – {s.date.max():%b %-d}")
    top, bot = max(v.max(), hi) + 2, min(v.min(), lo) - 2
    ax.axhspan(hi, top, color=PANEL); ax.axhspan(bot, lo, color=PANEL)
    ax.axhline(0, color="#8d9196", lw=1)
    for b in (hi, lo): ax.axhline(b, color=MID, lw=1.3, ls=(0, (5, 4)))
    x0 = s.date.min()
    ax.text(x0, top - .5, "SHORT GAMMA ZONE  (VRP > +2)", va="top", fontsize=10, color=GREY)
    ax.text(x0, bot + .5, "LONG GAMMA ZONE  (VRP < −5)", va="bottom", fontsize=10, color=GREY)
    ax.plot(s.date, v, color=BLUE, lw=2, zorder=3)
    on, flat = s.signal != "flat", s.signal == "flat"
    ax.scatter(s.date[on], v[on], s=46, color=BLUE, edgecolor="white", lw=1.5, zorder=4, label="Long or short signal")
    ax.scatter(s.date[flat], v[flat], s=40, color="white", edgecolor=BLUE, lw=1.5, zorder=4, label="Flat")
    last = s.iloc[-1]
    ax.annotate(f"{last.vrp*100:+.1f} pts · {last.signal}".replace("-", "−"), (last.date, last.vrp * 100),
                xytext=(10, 0), textcoords="offset points", va="center", fontsize=11, fontweight="bold", color=INK)
    ax.set_ylim(bot, top); ax.set_xlim(x0 - pd.Timedelta(days=1), s.date.max() + pd.Timedelta(days=9))
    ax.set_yticks([t for t in (-10, -5, 0, hi, 5, 10) if bot < t < top])
    ax.yaxis.set_major_formatter(lambda y, _: f"{y:+g}".replace("-", "−") if y else "0")
    dates(ax)
    ax.legend(loc="lower left", bbox_to_anchor=(0, -.2), ncol=2, frameon=False, fontsize=11)
    save(fig, "signal_history.png")


def pnl():
    b = pd.DataFrame(D["book"]); b["date"] = pd.to_datetime(b["date"])
    fig, ax = frame("Paper account P&L",
                    f"Realized plus open, options and hedge, USD · IBKR paper fills, {b.date.min():%b %-d} – {b.date.max():%b %-d}")
    ax.fill_between(b.date, b.total, 0, color=BLUE, alpha=.10, lw=0)
    ax.axhline(0, color="#8d9196", lw=1)
    ax.plot(b.date, b.realized, color=GREY, lw=1.6, ls=(0, (4, 3)), label="Realized")
    ax.plot(b.date, b.total, color=BLUE, lw=2.4, label="Total (realized + open)")
    end = b.iloc[-1]
    ax.scatter([end.date], [end.total], s=46, color=BLUE, edgecolor="white", lw=1.5, zorder=4)
    ax.annotate(money(end.total), (end.date, end.total), xytext=(10, 0), textcoords="offset points",
                va="center", fontsize=12, fontweight="bold", color=INK)
    big = min((t for t in D["trades"] if t["action"] == "close"), key=lambda t: t["pnl"])
    at = pd.Timestamp(big["date"]); y = float(b.loc[b.date == at, "total"].iloc[0])
    ax.annotate(f"Short {big['strike']:.0f} put stopped out\n{money(big['pnl'])} ({big['qty']} contracts)",
                (at, y), xytext=(-150, 40), textcoords="offset points", fontsize=10.5, color=INK,
                arrowprops=dict(arrowstyle="-", color=GREY, lw=1))
    ax.yaxis.set_major_formatter(lambda v, _: money(v) if v else "$0")
    ax.set_xlim(b.date.min() - pd.Timedelta(days=1), b.date.max() + pd.Timedelta(days=7))
    dates(ax)
    ax.legend(loc="lower left", bbox_to_anchor=(0, -.2), ncol=2, frameon=False, fontsize=11)
    save(fig, "pnl_history.png")


def books():
    ser = lambda rows: pd.Series({pd.Timestamp(r["date"]): r["total"] for r in rows})
    bk = {b["name"]: ser(b["book"]) for b in S["books"] if b.get("book")}
    assert bk["VRP band (paper.toml)"].equals(bk["Hedge band 10"])
    assert bk["Short only"].equals(bk["Short only, band 10"])
    start = min(s.index.min() for s in bk.values())
    live = ser(D["book"]); base = live[live.index < start].iloc[-1]
    live = live[live.index >= start]
    d0 = live.index[0] - pd.Timedelta(days=1)
    anchor = lambda s: pd.concat([pd.Series({d0: 0.0}), s])
    lines = [("VRP band, simulated from Nov 11 (live since Nov 19)", bk["VRP band (paper.toml)"], "#eb6834"),
             ("Short only (same as short only, band 10)", bk["Short only"], "#1baf7a"),
             ("Stress-sized 20-delta puts", bk["Stress-sized 20-delta puts"], "#eda100"),
             ("Stress-sized 25-delta puts", bk["Stress-sized 25-delta puts"], "#e87ba4"),
             ("Always short", bk["Always short, 1 contract"], "#008300")]
    fig, ax = plt.subplots(figsize=(11, 5.8), dpi=200)
    ax.set_title("Live and shadow books: cumulative P&L")
    ax.text(0, 1.02, f"Realized plus open, USD · live = IBKR paper fills, shadow = same daily data, simulated fills · "
            f"through {live.index.max():%b %-d}", transform=ax.transAxes, color=GREY, fontsize=11)
    ax.grid(axis="y", color=GRID, lw=1); ax.set_axisbelow(True); ax.tick_params(length=0)
    ax.axhline(0, color="#8d9196", lw=1)
    VRP, P20 = "#eb6834", "#eda100"
    SW = [pd.Timestamp("2026-11-12"), pd.Timestamp("2026-11-19")]  # decisions 0004, 0006
    L = pd.concat([pd.Series({d0: base}), live])
    L = pd.concat([L, pd.Series({SW[0]: float("nan")})]).sort_index().interpolate("time")
    ends = []
    for name, s, c in reversed(lines):
        s = anchor(s)
        ax.plot(s.index, s, color=c, lw=1.8, zorder=3)
        ax.scatter([s.index[-1]], [s.iloc[-1]], s=36, color=c, edgecolor="white", lw=1.5, zorder=5)
        ends.append([s.iloc[-1], name, s.index[-1]])
    top = max(4400, max(e[0] for e in ends) + 1700)
    segs = [(L[:SW[0]], VRP, "VRP band\n1 contract"), (L[SW[0]:SW[1]], P20, "20-delta put book\n(decision 0004)"),
            (L[SW[1]:], VRP, "VRP band again (0006)\nput still open until Nov 20 stop")]
    for x in SW: ax.axvline(x, color=GREY, lw=1, ls=(0, (2, 3)), zorder=1)
    for i, (seg, c, lab) in enumerate(segs):
        ax.plot(seg.index, seg, color=c, lw=4.2, zorder=6, solid_capstyle="butt",
                path_effects=[pe.Stroke(linewidth=5.8, foreground=INK), pe.Normal()])
        ax.text((seg.index[0] if i else d0) + pd.Timedelta(hours=6), top - 100, lab, fontsize=9.5, color=INK, va="top")
    ax.scatter([L.index[-1]], [L.iloc[-1]], s=50, color=VRP, edgecolor=INK, lw=1.5, zorder=7)
    ends.append([L.iloc[-1], "Live paper account (IBKR fills)", L.index[-1]])
    ends.sort(key=lambda e: -e[0])
    ys = [e[0] for e in ends]
    for i in range(1, len(ys)): ys[i] = min(ys[i], ys[i - 1] - 620)
    for (v, name, x), y in zip(ends, ys):
        ax.annotate(f"{money(v)}  {name}", (x, v), xytext=(x + pd.Timedelta(hours=14), y), textcoords="data",
                    va="center", fontsize=10.5, color=INK, fontweight="bold" if name.startswith("Live") else "normal")
    ax.set_xticks(pd.date_range(d0, live.index.max(), freq="2D"))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%b %-d"))
    ax.yaxis.set_major_formatter(lambda v, _: money(v) if v else "$0")
    ax.set_ylim(top=top); ax.set_xlim(d0 - pd.Timedelta(hours=12), live.index.max() + pd.Timedelta(days=9))
    ax.spines["bottom"].set_bounds(mdates.date2num(d0), mdates.date2num(live.index.max()))
    fig.text(.012, .02, "Thick outlined line = live account, coloured by the book it traded. Shadow books start Nov 11; "
             f"live is the account total since Oct 2 ({money(base)} at the Nov 10 close).\nHourly-signal shadow book: no data yet.",
             color=GREY, fontsize=10)
    fig.tight_layout(rect=(0, .07, 1, 1)); fig.savefig(OUT / "books_pnl.png", facecolor="white")
    for v, n, _ in ends: print(round(v), n)


signals(); pnl(); books()
