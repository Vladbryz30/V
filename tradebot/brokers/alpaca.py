"""Alpaca REST broker (stdlib only). Works with free paper accounts and live accounts.

Env vars: ALPACA_API_KEY, ALPACA_API_SECRET, ALPACA_PAPER=1 (default) or 0 for live.
"""
from __future__ import annotations

import json
import os
import urllib.request

from .base import Broker


class AlpacaBroker(Broker):
    name = "alpaca"

    def __init__(self, key: str | None = None, secret: str | None = None, paper: bool | None = None):
        self.key = key or os.environ.get("ALPACA_API_KEY")
        self.secret = secret or os.environ.get("ALPACA_API_SECRET")
        if not self.key or not self.secret:
            raise SystemExit("Set ALPACA_API_KEY and ALPACA_API_SECRET")
        if paper is None:
            paper = os.environ.get("ALPACA_PAPER", "1") != "0"
        self.base = "https://paper-api.alpaca.markets" if paper else "https://api.alpaca.markets"
        self.data = "https://data.alpaca.markets"

    def _req(self, method, url, body=None):
        req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None)
        req.add_header("APCA-API-KEY-ID", self.key)
        req.add_header("APCA-API-SECRET-KEY", self.secret)
        req.add_header("Content-Type", "application/json")
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}

    def _account(self):
        return self._req("GET", f"{self.base}/v2/account")

    def get_cash(self):
        return float(self._account()["cash"])

    def get_equity(self):
        return float(self._account()["equity"])

    def get_position(self, symbol):
        try:
            return int(float(self._req("GET", f"{self.base}/v2/positions/{symbol}")["qty"]))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return 0
            raise

    def get_price(self, symbol):
        d = self._req("GET", f"{self.data}/v2/stocks/{symbol}/trades/latest")
        return float(d["trade"]["p"])

    def get_bars(self, symbol, timeframe="1Day", limit=200):
        import pandas as pd
        d = self._req("GET", f"{self.data}/v2/stocks/{symbol}/bars?timeframe={timeframe}&limit={limit}&adjustment=all")
        bars = d.get("bars") or []
        return pd.Series([b["c"] for b in bars], index=pd.to_datetime([b["t"] for b in bars]), name="close")

    def is_market_open(self):
        return bool(self._req("GET", f"{self.base}/v2/clock")["is_open"])

    def submit_market_order(self, symbol, qty, side):
        return self._req("POST", f"{self.base}/v2/orders", {
            "symbol": symbol, "qty": str(qty), "side": side, "type": "market", "time_in_force": "day",
        })
