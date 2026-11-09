"""Price data loaders: CSV, Yahoo (optional yfinance), or synthetic for testing."""
from __future__ import annotations

import numpy as np
import pandas as pd


def load_csv(path: str) -> pd.DataFrame:
    df = pd.read_csv(path)
    df.columns = [c.strip().lower() for c in df.columns]
    date_col = "date" if "date" in df.columns else df.columns[0]
    df[date_col] = pd.to_datetime(df[date_col])
    df = df.set_index(date_col).sort_index()
    if "close" not in df.columns:
        raise ValueError("CSV needs a 'close' column")
    return df


def load_yahoo(symbol: str, period: str = "5y", interval: str = "1d") -> pd.DataFrame:
    try:
        import yfinance as yf
    except ImportError as e:
        raise SystemExit("pip install yfinance  (or use --csv / --synthetic)") from e
    df = yf.download(symbol, period=period, interval=interval, progress=False, auto_adjust=True)
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)
    df.columns = [c.lower() for c in df.columns]
    if df.empty:
        raise SystemExit(f"No data for {symbol}")
    return df


def synthetic(n: int = 1000, seed: int = 42, start: float = 100.0) -> pd.DataFrame:
    """Random-walk prices with regime changes. Good for exercising code, NOT for judging a strategy."""
    rng = np.random.default_rng(seed)
    drift = np.repeat(rng.normal(0.0004, 0.0015, n // 100 + 1), 100)[:n]
    rets = rng.normal(drift, 0.012)
    close = start * np.exp(np.cumsum(rets))
    idx = pd.bdate_range("2020-01-01", periods=n)
    return pd.DataFrame({"close": close}, index=idx)
