# tradebot

A small trading bot that you can test offline, paper-trade, and then run around the clock.

## ⚠️ Merrill Edge

**Merrill Edge has no public trading API**, so no bot can legally or reliably place orders there.
The only workaround (browser automation logging in as you) breaks Merrill's terms of service, can get
your account restricted, and stops working at the next 2FA prompt or site change.
`tradebot/brokers/merrill.py` is a placeholder: if Merrill ever ships an API, fill in those methods and nothing else changes.

Your realistic options:
1. **Run the bot against a broker that has an API.** Alpaca is wired in (free paper account, commission-free live).
   Interactive Brokers, Schwab, Tradier, and Tastytrade also have APIs if you'd rather write an adapter.
2. **Signals-only mode on Merrill.** Run `live --dry-run`. It logs the BUY/SELL it *would* place, and you
   enter those trades in Merrill yourself.

## Quick start

```bash
pip install -r requirements.txt
python -m unittest discover -s tests          # run tests

# 1) Backtest
python -m tradebot backtest --symbol SPY --period 10y     # needs yfinance
python -m tradebot backtest --csv my_prices.csv           # any CSV with date + close
python -m tradebot backtest --synthetic                   # offline smoke test

# 2) Paper replay: runs the real engine + risk manager bar by bar on a fake account
python -m tradebot paper --symbol SPY --cash 10000

# 3) Live loop against Alpaca PAPER (fake money)
cp .env.example .env   # add keys from https://app.alpaca.markets (paper)
set -a; . ./.env; set +a
python -m tradebot live --symbols SPY,QQQ --dry-run --once   # check one decision, no orders
python -m tradebot live --symbols SPY,QQQ                    # run continuously
```

Stop it at any time by creating a file called `STOP` in the working directory (or Ctrl-C).

## Running 24/7

The `live` loop never exits on its own. It checks every `--interval` seconds, skips ticks while the market
is closed, and logs any error and keeps going. Host it somewhere that stays on:

- **Docker** (any VPS): `cd deploy && docker compose up -d`
- **systemd**: see `deploy/tradebot.service`

Note: US stocks only trade during market hours (plus pre-market and after-hours sessions), so the bot is
*running* 24/7 but only *trading* while the market is open. True 24/7 trading only exists in crypto.

## Strategy

`sma_rsi` (default): go long when the 20-day SMA is above the 50-day SMA and RSI(14) is below 70.
Exit when the fast SMA crosses back below the slow one or RSI goes above 80. It is long or flat, never short.
Tune it with `--fast` / `--slow`. To add a strategy, write a class with `.warmup` and `.signals(close) -> 0/1 Series`
and register it in `STRATEGIES`.

## Risk controls (`tradebot/risk.py`)

- Max 10% of equity per symbol (`--max-position-pct`)
- Halts new buys for the day after a 3% daily drawdown
- Max 20 orders/day; keeps a cash buffer
- Sells (risk-reducing) are always allowed

## Honest caveats

- A good backtest does not mean future profit. Simple MA crossovers usually trail buy-and-hold in bull markets;
  their main benefit is smaller drawdowns.
- Paper-trade for weeks before you set `ALPACA_PAPER=0`, then start with small size.
- Market orders on illiquid symbols can fill badly. Stick to liquid ETFs and large caps.
