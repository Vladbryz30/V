"""CLI:  python -m tradebot {backtest,paper,live} ..."""
from __future__ import annotations

import argparse
import logging
import os
import sys
import time

from .backtest import run_backtest
from .brokers.paper import PaperBroker
from .data import load_csv, load_yahoo, synthetic
from .engine import step
from .risk import RiskConfig, RiskManager
from .strategy import STRATEGIES

log = logging.getLogger("tradebot")


def _data(args):
    if args.csv:
        return load_csv(args.csv)
    if args.synthetic:
        return synthetic()
    return load_yahoo(args.symbol, period=args.period)


def _strategy(args):
    return STRATEGIES[args.strategy](fast=args.fast, slow=args.slow)


def cmd_backtest(args):
    df = _data(args)
    strat = _strategy(args)
    res = run_backtest(df["close"], strat.signals(df["close"]), cost_bps=args.cost_bps)
    print(f"{args.symbol}  {df.index[0].date()} -> {df.index[-1].date()}  ({len(df)} bars)\n")
    print(res.summary())
    if args.out:
        res.equity.to_csv(args.out)
        print(f"\nEquity curve written to {args.out}")


def cmd_paper(args):
    """Replay history bar-by-bar through the real engine + a simulated broker."""
    df = _data(args)
    strat = _strategy(args)
    broker = PaperBroker(cash=args.cash)
    risk = RiskManager(RiskConfig(max_position_pct=args.max_position_pct))
    for i in range(len(df)):
        closes = df["close"].iloc[: i + 1]
        broker.set_price(args.symbol, float(closes.iloc[-1]))
        step(broker, risk, strat, args.symbol, closes)
    print(f"\nFills: {len(broker.fills)}   Start: ${args.cash:,.2f}   End equity: ${broker.get_equity():,.2f}"
          f"   ({broker.get_equity() / args.cash - 1:+.2%})")


def cmd_live(args):
    from .brokers import alpaca, merrill  # noqa: F401
    if args.broker == "merrill":
        merrill.MerrillEdgeBroker()
    broker = alpaca.AlpacaBroker()
    strat = _strategy(args)
    risk = RiskManager(RiskConfig(max_position_pct=args.max_position_pct))
    symbols = [s.strip().upper() for s in args.symbols.split(",")]
    mode = "PAPER" if "paper" in broker.base else "LIVE MONEY"
    log.warning("Starting %s loop on %s for %s (dry_run=%s)", mode, broker.name, symbols, args.dry_run)
    while True:
        if os.path.exists(args.kill_file):
            log.warning("Kill file %s found - stopping.", args.kill_file)
            return
        try:
            if broker.is_market_open():
                for sym in symbols:
                    closes = broker.get_bars(sym, timeframe=args.timeframe, limit=max(250, strat.warmup + 5))
                    step(broker, risk, strat, sym, closes, dry_run=args.dry_run)
            else:
                log.info("Market closed; sleeping.")
        except Exception:  # keep the 24/7 loop alive; log and retry next tick
            log.exception("Tick failed")
        if args.once:
            return
        time.sleep(args.interval)


def main(argv=None):
    p = argparse.ArgumentParser(prog="tradebot")
    p.add_argument("-v", "--verbose", action="store_true")
    sub = p.add_subparsers(dest="cmd", required=True)

    def common(sp):
        sp.add_argument("--strategy", default="sma_rsi", choices=list(STRATEGIES))
        sp.add_argument("--fast", type=int, default=20)
        sp.add_argument("--slow", type=int, default=50)
        sp.add_argument("--max-position-pct", type=float, default=0.10)

    def data_args(sp):
        sp.add_argument("--symbol", default="SPY")
        sp.add_argument("--period", default="5y")
        sp.add_argument("--csv")
        sp.add_argument("--synthetic", action="store_true", help="random-walk data (offline testing)")

    b = sub.add_parser("backtest"); common(b); data_args(b)
    b.add_argument("--cost-bps", type=float, default=5.0)
    b.add_argument("--out")
    b.set_defaults(func=cmd_backtest)

    pp = sub.add_parser("paper"); common(pp); data_args(pp)
    pp.add_argument("--cash", type=float, default=10_000)
    pp.set_defaults(func=cmd_paper)

    lv = sub.add_parser("live"); common(lv)
    lv.add_argument("--broker", default="alpaca", choices=["alpaca", "merrill"])
    lv.add_argument("--symbols", default="SPY")
    lv.add_argument("--timeframe", default="1Day")
    lv.add_argument("--interval", type=int, default=300, help="seconds between checks")
    lv.add_argument("--dry-run", action="store_true", help="log decisions, place no orders")
    lv.add_argument("--once", action="store_true")
    lv.add_argument("--kill-file", default="STOP")
    lv.set_defaults(func=cmd_live)

    args = p.parse_args(argv)
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO,
                        format="%(asctime)s %(levelname)s %(message)s", stream=sys.stdout)
    if args.cmd != "live" and not args.verbose:
        logging.getLogger("tradebot").setLevel(logging.WARNING if args.cmd == "backtest" else logging.INFO)
    args.func(args)


if __name__ == "__main__":
    main()
