# Front Office

An NHL general manager simulator. Open `index.html` in a browser; there is no build step.

You set lines, trade players and picks, extend and sign players under the salary cap, use waivers and injured
reserve, scout and draft, and answer to an owner who can fire you.

The game opens in simple mode, where an assistant GM runs lines, call-ups and injuries. Switch to full control on the
Home screen.

- `engine.js`: every game rule, no interface code. Ratings, salaries, trades, the sim and the season calendar.
- `ui.js`, `index.html`: the interface.
- `data.js`: real rosters and stats from the NHL's public site. Refresh with `python3 build_data.py`.
- `test.js`: `node test.js 5` simulates five seasons and prints sanity numbers. Add `fake` to use fictional players.

Real: clubs, players, ages, stats, draft positions, the 2026-27 cap ($104M) and floor, minimum salaries, 84 games.
Estimated or made up: ratings, salaries, contract lengths, clauses, coaches, free agents, draft classes and some farm
players. Not modelled: offer sheets, arbitration, conditional picks and the playoff cap.

Unofficial fan project, not affiliated with the NHL.

## Career mode

`career.js` is the "Be a player" mode. You create a skater, choose between offers, train, answer interviews and play one timed moment per game (four choices, ten seconds, one right answer). `moments.js` draws the live view: lanes open and close during the ten seconds, one to three of the openings are real, and a choice is right if it is open when you pick it. The rules for contracts, training, relationships and how a moment changes the score are in the career section of `engine.js`. It saves separately from the GM game (`frontoffice.career`).
