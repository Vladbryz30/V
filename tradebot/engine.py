"""Decision engine shared by replay (paper) and live loops."""
from __future__ import annotations

import logging

import pandas as pd

from .brokers.base import Broker
from .risk import RiskManager

log = logging.getLogger("tradebot")


def step(broker: Broker, risk: RiskManager, strategy, symbol: str, closes: pd.Series,
         dry_run: bool = False) -> dict | None:
    """Look at history, decide, and trade at most once for one symbol."""
    if len(closes) < strategy.warmup:
        log.info("%s: not enough history (%d < %d)", symbol, len(closes), strategy.warmup)
        return None
    want_long = int(strategy.signals(closes).iloc[-1]) == 1
    held = broker.get_position(symbol)
    equity = broker.get_equity()
    risk.new_bar(pd.Timestamp(closes.index[-1]).date(), equity)

    order = None
    if want_long and held == 0:
        qty = risk.size_buy(equity, broker.get_cash(), broker.get_price(symbol))
        if qty > 0:
            order = (qty, "buy")
    elif not want_long and held > 0:
        order = (held, "sell")

    if order is None:
        return None
    # sells that reduce risk are always allowed; buys respect the halt / order cap
    if order[1] == "buy" and not risk.allow_order():
        log.warning("%s: buy blocked by risk manager (halted=%s)", symbol, risk.halted)
        return None
    log.info("%s: %s %d @ ~%.2f%s", symbol, order[1].upper(), order[0], broker.get_price(symbol),
             " [DRY RUN]" if dry_run else "")
    if dry_run:
        return {"symbol": symbol, "qty": order[0], "side": order[1], "dry_run": True}
    risk.record_order()
    return broker.submit_market_order(symbol, order[0], order[1])
