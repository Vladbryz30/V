"""Risk controls applied before any order is sent."""
from __future__ import annotations

import math
from dataclasses import dataclass


@dataclass
class RiskConfig:
    max_position_pct: float = 0.10   # max share of equity in one symbol
    max_daily_loss_pct: float = 0.03  # halt trading for the day past this drawdown
    max_orders_per_day: int = 20
    min_cash_buffer: float = 100.0


class RiskManager:
    def __init__(self, cfg: RiskConfig):
        self.cfg = cfg
        self.day = None
        self.start_equity = None
        self.orders_today = 0
        self.halted = False

    def new_bar(self, day, equity: float) -> None:
        if day != self.day:
            self.day, self.start_equity, self.orders_today, self.halted = day, equity, 0, False
        if self.start_equity and equity < self.start_equity * (1 - self.cfg.max_daily_loss_pct):
            self.halted = True

    def size_buy(self, equity: float, cash: float, price: float) -> int:
        budget = min(equity * self.cfg.max_position_pct, cash - self.cfg.min_cash_buffer)
        return max(0, math.floor(budget / price)) if price > 0 else 0

    def allow_order(self) -> bool:
        return not self.halted and self.orders_today < self.cfg.max_orders_per_day

    def record_order(self) -> None:
        self.orders_today += 1
