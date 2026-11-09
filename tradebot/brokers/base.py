from __future__ import annotations

from abc import ABC, abstractmethod


class Broker(ABC):
    name = "base"

    @abstractmethod
    def get_price(self, symbol: str) -> float: ...

    @abstractmethod
    def get_position(self, symbol: str) -> int: ...

    @abstractmethod
    def get_cash(self) -> float: ...

    @abstractmethod
    def get_equity(self) -> float: ...

    @abstractmethod
    def submit_market_order(self, symbol: str, qty: int, side: str) -> dict: ...

    def is_market_open(self) -> bool:
        return True
