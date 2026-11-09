"""Vectorised long/flat backtester with commission and slippage."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd


@dataclass
class BacktestResult:
    equity: pd.Series
    trades: int
    total_return: float
    buy_hold_return: float
    cagr: float
    sharpe: float
    max_drawdown: float
    win_rate: float

    def summary(self) -> str:
        return (
            f"Trades:          {self.trades}\n"
            f"Total return:    {self.total_return:+.2%}\n"
            f"Buy & hold:      {self.buy_hold_return:+.2%}\n"
            f"CAGR:            {self.cagr:+.2%}\n"
            f"Sharpe (ann.):   {self.sharpe:.2f}\n"
            f"Max drawdown:    {self.max_drawdown:.2%}\n"
            f"Win rate:        {self.win_rate:.1%}"
        )


def run_backtest(close: pd.Series, signal: pd.Series, cost_bps: float = 5.0,
                 periods_per_year: int = 252) -> BacktestResult:
    """Signal at bar t is acted on at bar t+1 (no look-ahead)."""
    pos = signal.shift(1).fillna(0)
    rets = close.pct_change().fillna(0)
    turnover = pos.diff().abs().fillna(pos.abs())
    strat = pos * rets - turnover * cost_bps / 10_000
    equity = (1 + strat).cumprod()

    years = max(len(close) / periods_per_year, 1e-9)
    total = equity.iloc[-1] - 1
    sd = strat.std()
    sharpe = float(strat.mean() / sd * np.sqrt(periods_per_year)) if sd > 0 else 0.0
    dd = float((equity / equity.cummax() - 1).min())

    # per-trade P&L
    entries = (pos.diff() == 1)
    trade_id = entries.cumsum().where(pos == 1)
    trade_pnl = (1 + strat).groupby(trade_id).prod() - 1 if trade_id.notna().any() else pd.Series(dtype=float)
    trades = int(entries.sum() + (1 if pos.iloc[0] == 1 else 0))
    win_rate = float((trade_pnl > 0).mean()) if len(trade_pnl) else 0.0

    return BacktestResult(
        equity=equity, trades=trades, total_return=float(total),
        buy_hold_return=float(close.iloc[-1] / close.iloc[0] - 1),
        cagr=float(equity.iloc[-1] ** (1 / years) - 1), sharpe=sharpe,
        max_drawdown=dd, win_rate=win_rate,
    )
