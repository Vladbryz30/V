"""Local simulated broker. No network, no money. Fills at last price +/- slippage."""
from __future__ import annotations

from .base import Broker


class PaperBroker(Broker):
    name = "paper"

    def __init__(self, cash: float = 10_000.0, slippage_bps: float = 5.0):
        self.cash = cash
        self.positions: dict[str, int] = {}
        self.prices: dict[str, float] = {}
        self.slippage = slippage_bps / 10_000
        self.fills: list[dict] = []

    def set_price(self, symbol: str, price: float) -> None:
        self.prices[symbol] = price

    def get_price(self, symbol):
        return self.prices[symbol]

    def get_position(self, symbol):
        return self.positions.get(symbol, 0)

    def get_cash(self):
        return self.cash

    def get_equity(self):
        return self.cash + sum(q * self.prices.get(s, 0) for s, q in self.positions.items())

    def submit_market_order(self, symbol, qty, side):
        if qty <= 0:
            raise ValueError("qty must be positive")
        px = self.prices[symbol] * (1 + self.slippage if side == "buy" else 1 - self.slippage)
        if side == "buy":
            if px * qty > self.cash:
                raise ValueError("insufficient cash")
            self.cash -= px * qty
            self.positions[symbol] = self.get_position(symbol) + qty
        elif side == "sell":
            if qty > self.get_position(symbol):
                raise ValueError("cannot sell more than held (no shorting)")
            self.cash += px * qty
            self.positions[symbol] = self.get_position(symbol) - qty
        else:
            raise ValueError(side)
        fill = {"symbol": symbol, "qty": qty, "side": side, "price": px}
        self.fills.append(fill)
        return fill
