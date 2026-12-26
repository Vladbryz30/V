"""Fetch current NHL rosters, prospects and stats and write data.js.

    python3 build_data.py

Rows: skater [name, pos, birth, GP, G, A, +/-, TOI minutes, draft position]; goalie [name, 'G', birth, GP, save pct, shots, 0, 0, draft position].
Stats add up last season and this one.
"""
import datetime, json, os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
API = 'https://api-web.nhle.com/v1/'
HERE = os.path.dirname(os.path.abspath(__file__))
TEAMS = 'BOS BUF DET FLA MTL OTT TBL TOR CAR CBJ NJD NYI NYR PHI PIT WSH CHI COL DAL MIN NSH STL UTA WPG ANA CGY EDM LAK SEA SJS VAN VGK'.split()
SEASONS = ['20252026', '20262027']

def get(path, optional=False):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30) as r:
                return json.load(r)
        except Exception as e:
            if getattr(e, 'code', 0) == 404 and optional: return None
            if i == 4:
                if optional: print('skipped', path, e); return None
                raise
            time.sleep(2 ** i)

with ThreadPoolExecutor(4) as ex:
    stats = list(ex.map(lambda a: get(f'club-stats/{a[0]}/{a[1]}/2', True), [(t, s) for s in SEASONS for t in TEAMS]))
    rosters = list(ex.map(lambda t: get(f'roster/{t}/current'), TEAMS))
    prospects = list(ex.map(lambda t: get(f'prospects/{t}', True), TEAMS))
    ranks = list(ex.map(lambda c: get(f'draft/rankings/2027/{c}', True), [1, 2, 3, 4]))

tot = {}
for s in filter(None, stats):
    for p in s.get('skaters', []):
        t = tot.setdefault(p['playerId'], [0] * 5); g = p['gamesPlayed']
        for i, v in enumerate([g, p['goals'], p['assists'], p['plusMinus'], p['avgTimeOnIcePerGame'] / 60 * g]): t[i] += v
    for p in s.get('goalies', []):
        t = tot.setdefault(p['playerId'], [0] * 5); n = p.get('shotsAgainst') or 0
        t[0] += p['gamesPlayed']; t[1] += (p.get('savePercentage') or 0) * n; t[2] += n

young = [p['id'] for r in rosters + [q for q in prospects if q] for k in ('forwards', 'defensemen', 'goalies') for p in r.get(k, []) if p.get('birthDate', '') >= '2002']
listed = {p['id'] for r in rosters for k in ('forwards', 'defensemen', 'goalies') for p in r[k]}
# regulars missing from the active lists are mostly injured; their own page names their club
missing = [i for i, t in tot.items() if i not in listed and t[0] >= 20]
with ThreadPoolExecutor(6) as ex:
    land = {i: d for i, d in zip(young + missing, ex.map(lambda i: get(f'player/{i}/landing', True), young + missing)) if d}
pick = {i: (d.get('draftDetails') or {}).get('overallPick', 0) for i, d in land.items()}
extra = {t: [] for t in TEAMS}
for i in missing:
    d = land.get(i)
    if d and d.get('isActive') and d.get('currentTeamAbbrev') in extra:
        extra[d['currentTeamAbbrev']].append({'id': i, 'firstName': d['firstName'], 'lastName': d['lastName'], 'positionCode': d['position'], 'birthDate': d['birthDate']})

def row(p):
    n = p['firstName']['default'] + ' ' + p['lastName']['default']; pos = p['positionCode']; t = tot.get(p['id'], [0] * 5)
    if pos == 'G': return [n, pos, p['birthDate'], t[0], round(t[1] / t[2], 4) if t[2] else 0, t[2], 0, 0, pick.get(p['id'], 0)]
    return [n, pos, p['birthDate'], t[0], t[1], t[2], t[3], round(t[4] / t[0], 1) if t[0] else 0, pick.get(p['id'], 0)]

KEYS = ('forwards', 'defensemen', 'goalies'); out = {'asOf': datetime.date.today().isoformat(), 'teams': {}, 'draft': []}
seen = listed | {p['id'] for l in extra.values() for p in l}
for t, r, q in zip(TEAMS, rosters, prospects):
    pr = []
    for k in KEYS:
        for p in (q or {}).get(k, []):
            if p['id'] not in seen and p.get('birthDate', '') >= '2000': seen.add(p['id']); pr.append(row(p))
    pr.sort(key=lambda x: (-x[3], x[8] or 300))
    out['teams'][t] = {'roster': [row(p) for k in KEYS for p in r[k]] + [row(p) for p in extra[t]], 'prospects': pr}
# Central Scouting ranks four separate lists; interleave them, skaters first
lists = [[(p.get('midtermRank') or p.get('finalRank') or 999, i, p) for p in (r or {}).get('rankings', [])] for i, r in enumerate(ranks)]
w = {0: 1.0, 1: 2.0, 2: 9.0, 3: 9.0}
for rk, i, p in sorted((x for l in lists for x in l), key=lambda x: x[0] * w[x[1]]):
    if rk < 999: out['draft'].append([p['firstName'] + ' ' + p['lastName'], {'LW': 'L', 'RW': 'R', 'LD': 'D', 'RD': 'D', 'F': 'C'}.get(p.get('positionCode', 'C').split('/')[0], p.get('positionCode', 'C')[:1])])
out['draft'] = out['draft'][:230]
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(HERE, 'data.js'), 'w').write('window.NHL_DATA=' + s.replace('<', '\\u003c') + ';\n')
print('teams', len(out['teams']), 'roster', sum(len(t['roster']) for t in out['teams'].values()), 'prospects', sum(len(t['prospects']) for t in out['teams'].values()), 'draft', len(out['draft']), 'KB', len(s) // 1024, 'team sizes', min(len(t['roster']) for t in out['teams'].values()), max(len(t['roster']) for t in out['teams'].values()))
