import unittest

import pandas as pd

from tradebot.backtest import run_backtest
from tradebot.brokers.merrill import MerrillEdgeBroker
from tradebot.brokers.paper import PaperBroker
from tradebot.data import synthetic
from tradebot.engine import step
from tradebot.risk import RiskConfig, RiskManager
from tradebot.strategy import SmaCrossRsi


class TestBot(unittest.TestCase):
    def setUp(self):
        self.df = synthetic(600)
        self.strat = SmaCrossRsi(fast=10, slow=30)

    def test_signals_binary_and_warmup_flat(self):
        s = self.strat.signals(self.df["close"])
        self.assertTrue(set(s.unique()) <= {0, 1})
        self.assertTrue((s.iloc[:29] == 0).all())

    def test_backtest_no_lookahead(self):
        close = pd.Series([100, 110, 121.0], index=pd.bdate_range("2024-01-01", periods=3))
        sig = pd.Series([0, 0, 1], index=close.index)  # signal on last bar can't earn that bar
        self.assertAlmostEqual(run_backtest(close, sig, cost_bps=0).total_return, 0.0)

    def test_backtest_always_long_equals_buy_hold(self):
        c = self.df["close"]
        res = run_backtest(c, pd.Series(1, index=c.index), cost_bps=0)
        exp = c.iloc[-1] / c.iloc[0] - 1  # bought at bar-0 close
        self.assertAlmostEqual(res.total_return, exp, places=6)

    def test_paper_broker_rejects_overspend_and_short(self):
        b = PaperBroker(cash=100, slippage_bps=0)
        b.set_price("X", 50)
        with self.assertRaises(ValueError):
            b.submit_market_order("X", 3, "buy")
        with self.assertRaises(ValueError):
            b.submit_market_order("X", 1, "sell")

    def test_replay_respects_position_limit(self):
        b = PaperBroker(cash=10_000, slippage_bps=0)
        risk = RiskManager(RiskConfig(max_position_pct=0.1))
        for i in range(len(self.df)):
            closes = self.df["close"].iloc[: i + 1]
            b.set_price("X", float(closes.iloc[-1]))
            step(b, risk, self.strat, "X", closes)
            self.assertLessEqual(b.get_position("X") * closes.iloc[-1], b.get_equity() * 0.1 + 1e-6 + closes.iloc[-1])
        self.assertGreater(len(b.fills), 0)

    def test_daily_loss_halt_blocks_buys(self):
        r = RiskManager(RiskConfig(max_daily_loss_pct=0.03))
        r.new_bar("d1", 1000)
        r.new_bar("d1", 960)
        self.assertFalse(r.allow_order())
        r.new_bar("d2", 960)
        self.assertTrue(r.allow_order())

    def test_merrill_not_available(self):
        with self.assertRaises(NotImplementedError):
            MerrillEdgeBroker()


if __name__ == "__main__":
    unittest.main()
