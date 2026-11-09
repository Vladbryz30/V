"""Trading strategies. A strategy turns a price history into a target signal.

Signal convention: 1 = want to be long, 0 = want to be flat.
"""
from __future__ import annotations

import pandas as pd


def rsi(close: pd.Series, period: int = 14) -> pd.Series:
    delta = close.diff()
    gain = delta.clip(lower=0).ewm(alpha=1 / period, adjust=False).mean()
    loss = (-delta.clip(upper=0)).ewm(alpha=1 / period, adjust=False).mean()
    rs = gain / loss.replace(0, float("nan"))
    return (100 - 100 / (1 + rs)).fillna(100)


class SmaCrossRsi:
    """Long when the fast SMA is above the slow SMA and RSI isn't overbought.

    Exit when the fast SMA drops below the slow SMA or RSI goes above `rsi_exit`.
    """

    def __init__(self, fast: int = 20, slow: int = 50, rsi_period: int = 14,
                 rsi_entry_max: float = 70, rsi_exit: float = 80):
        if fast >= slow:
            raise ValueError("fast must be < slow")
        self.fast, self.slow = fast, slow
        self.rsi_period, self.rsi_entry_max, self.rsi_exit = rsi_period, rsi_entry_max, rsi_exit

    @property
    def warmup(self) -> int:
        return self.slow + 1

    def signals(self, close: pd.Series) -> pd.Series:
        fast = close.rolling(self.fast).mean()
        slow = close.rolling(self.slow).mean()
        r = rsi(close, self.rsi_period)
        out, pos = [], 0
        for f, s, rv in zip(fast, slow, r):
            if pd.isna(f) or pd.isna(s):
                pos = 0
            elif pos == 0 and f > s and rv < self.rsi_entry_max:
                pos = 1
            elif pos == 1 and (f < s or rv > self.rsi_exit):
                pos = 0
            out.append(pos)
        return pd.Series(out, index=close.index, name="signal")


STRATEGIES = {"sma_rsi": SmaCrossRsi}
