"""Merrill Edge adapter - intentionally not implemented.

Merrill Edge does not offer a public trading API for retail accounts, so there is no
supported way for software to place orders. The only option would be scripting a
browser to log in as you and click through the site, which:
  * violates Merrill's online access terms and can get the account restricted,
  * breaks on 2FA prompts, site redesigns, and session timeouts,
  * stores your banking login on a server.

If Merrill ever publishes an API, implement the Broker methods here and the rest of
the bot works unchanged. Until then, run the strategy against a broker with an API
(see brokers/alpaca.py), or use the bot's signals as alerts and place trades by hand.
"""
from .base import Broker


class MerrillEdgeBroker(Broker):
    name = "merrill"

    def __init__(self, *a, **k):
        raise NotImplementedError(__doc__)

    get_price = get_position = get_cash = get_equity = submit_market_order = None  # type: ignore
