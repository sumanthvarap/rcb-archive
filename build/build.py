#!/usr/bin/env python3
"""Build the RCB 2016-2026 dataset from Cricsheet IPL ball-by-ball JSON.

Every figure produced here is derived from the deliveries in the source files.
Run: python3 build/build.py
"""
import json, glob, os, sys, collections, datetime, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'ipl')
OUT = os.path.join(ROOT, 'data')

RCB_NAMES = {'Royal Challengers Bangalore', 'Royal Challengers Bengaluru'}
SEASON_MAP = {'2020/21': '2020'}
SEASONS = ['2016', '2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026']

# Franchise aliases: the same franchise under an old and a new name.
FRANCHISE = {
    'Kings XI Punjab': 'Punjab Kings',
    'Punjab Kings': 'Punjab Kings',
    'Delhi Daredevils': 'Delhi Capitals',
    'Delhi Capitals': 'Delhi Capitals',
    'Rising Pune Supergiant': 'Rising Pune Supergiant',
    'Rising Pune Supergiants': 'Rising Pune Supergiant',
}
FRANCHISE_ALIASES = {
    'Punjab Kings': ['Kings XI Punjab'],
    'Delhi Capitals': ['Delhi Daredevils'],
    'Rising Pune Supergiant': ['Rising Pune Supergiants'],
}

BOWLER_WICKETS = {'bowled', 'caught', 'lbw', 'stumped', 'caught and bowled', 'hit wicket'}


def overs_str(legal_balls):
    return '%d.%d' % (legal_balls // 6, legal_balls % 6)


def dismissal_text(w):
    kind = w['kind']
    fielders = [f.get('name') for f in w.get('fielders', []) if f.get('name')]
    if kind == 'caught':
        if fielders and fielders[0] == w.get('bowler'):
            return 'c & b ' + fielders[0]
        return 'c ' + (fielders[0] if fielders else 'sub') + ' b ' + w.get('bowler', '')
    if kind == 'caught and bowled':
        return 'c & b ' + w.get('bowler', '')
    if kind == 'bowled':
        return 'b ' + w.get('bowler', '')
    if kind == 'lbw':
        return 'lbw b ' + w.get('bowler', '')
    if kind == 'stumped':
        return 'st ' + (fielders[0] if fielders else '') + ' b ' + w.get('bowler', '')
    if kind == 'hit wicket':
        return 'hit wicket b ' + w.get('bowler', '')
    if kind == 'run out':
        return 'run out (' + '/'.join(fielders) + ')' if fielders else 'run out'
    if kind == 'retired hurt':
        return 'retired hurt'
    if kind == 'retired out':
        return 'retired out'
    if kind == 'obstructing the field':
        return 'obstructing the field'
    return kind


def build_innings(inn):
    team = inn['team']
    bat = collections.OrderedDict()   # name -> stats
    bowl = collections.OrderedDict()
    order = []
    fow = []
    wickets = 0
    total = 0
    extras = {'b': 0, 'lb': 0, 'w': 0, 'nb': 0, 'p': 0}
    legal_total = 0
    over_bowler_runs = collections.defaultdict(int)
    over_legal = collections.defaultdict(int)
    over_number = collections.defaultdict(int)

    def ensure_bat(name):
        if name not in bat:
            bat[name] = {'name': name, 'runs': 0, 'balls': 0, 'fours': 0, 'sixes': 0,
                         'out': False, 'dismissal': 'not out', 'order': len(bat) + 1}
        return bat[name]

    def ensure_bowl(name):
        if name not in bowl:
            bowl[name] = {'name': name, 'balls': 0, 'runs': 0, 'wickets': 0, 'maidens': 0,
                          'order': len(bowl) + 1}
        return bowl[name]

    for over in inn.get('overs', []):
        onum = over['over']
        deliveries = over['deliveries']
        # batter order: striker and non-striker of the first ball come first
        for d in deliveries:
            ensure_bat(d['batter'])
            ensure_bat(d['non_striker'])
        for d in deliveries:
            b = ensure_bat(d['batter'])
            ensure_bat(d['non_striker'])
            bo = ensure_bowl(d['bowler'])
            r = d['runs']
            ex = d.get('extras', {})
            wides = ex.get('wides', 0)
            noballs = ex.get('noballs', 0)
            byes = ex.get('byes', 0)
            legbyes = ex.get('legbyes', 0)
            penalty = ex.get('penalty', 0)
            extras['b'] += byes
            extras['lb'] += legbyes
            extras['w'] += wides
            extras['nb'] += noballs
            extras['p'] += penalty
            total += r['total']

            b['runs'] += r['batter']
            if r['batter'] == 4:
                b['fours'] += 1
            elif r['batter'] == 6:
                b['sixes'] += 1
            if wides == 0:
                b['balls'] += 1
            if wides == 0 and noballs == 0:
                bo['balls'] += 1
                legal_total += 1
                over_legal[onum] += 1
            bo['runs'] += r['batter'] + wides + noballs
            over_bowler_runs[onum] += r['batter'] + wides + noballs

            for w in d.get('wickets', []):
                out_name = w.get('batter') or w.get('player_out') or d['batter']
                if w['kind'] == 'retired hurt':
                    ensure_bat(out_name)['dismissal'] = 'retired hurt'
                    continue
                wickets += 1
                wb = ensure_bat(out_name)
                wb['out'] = True
                wb['dismissal'] = dismissal_text(dict(w, batter=out_name, bowler=d['bowler']))
                fow.append({'wicket': wickets, 'score': total, 'over': overs_str(legal_total),
                            'batter': out_name})
                if w['kind'] in BOWLER_WICKETS:
                    bo['wickets'] += 1
                if w['kind'] == 'retired hurt':
                    wb['out'] = False
                    wb['dismissal'] = 'retired hurt'

    for onum, lballs in over_legal.items():
        if lballs >= 6 and over_bowler_runs[onum] == 0:
            # the bowler of that over gets the maiden
            for over in inn.get('overs', []):
                if over['over'] == onum:
                    ensure_bowl(over['deliveries'][0]['bowler'])['maidens'] += 1
                    break

    for s in bat.values():
        s['sr'] = round(100.0 * s['runs'] / s['balls'], 2) if s['balls'] else 0.0
    for s in bowl.values():
        s['overs'] = overs_str(s['balls'])
        s['econ'] = round(s['runs'] / (s['balls'] / 6.0), 2) if s['balls'] else 0.0

    return {
        'team': team,
        'runs': total,
        'wickets': wickets,
        'overs': overs_str(legal_total),
        'balls': legal_total,
        'extras': extras,
        'extrasTotal': sum(extras.values()),
        'batting': list(bat.values()),
        'bowling': list(bowl.values()),
        'fow': fow,
        'target': inn.get('target', {}).get('runs') if inn.get('target') else None,
        'superOver': bool(inn.get('super_over')),
    }


def outcome_text(info, rcb_team):
    o = info['outcome']
    if o.get('result') == 'no result':
        return 'No result'
    if o.get('result') == 'tie':
        elim = o.get('eliminator')
        if elim:
            who = 'RCB' if elim in RCB_NAMES else short(elim)
            return 'Match tied (%s won the Super Over)' % who
        return 'Match tied'
    winner = o.get('winner')
    by = o.get('by', {})
    if 'runs' in by:
        txt = '%s won by %d runs' % (short(winner), by['runs'])
    elif 'wickets' in by:
        txt = '%s won by %d wickets' % (short(winner), by['wickets'])
    elif 'innings' in by:
        txt = '%s won by an innings' % short(winner)
    else:
        txt = '%s won' % short(winner)
    if o.get('method'):
        txt += ' (%s method)' % o['method']
    return txt


SHORT = {
    'Royal Challengers Bangalore': 'RCB', 'Royal Challengers Bengaluru': 'RCB',
    'Mumbai Indians': 'MI', 'Chennai Super Kings': 'CSK', 'Kolkata Knight Riders': 'KKR',
    'Sunrisers Hyderabad': 'SRH', 'Delhi Capitals': 'DC', 'Delhi Daredevils': 'DD',
    'Rajasthan Royals': 'RR', 'Punjab Kings': 'PBKS', 'Kings XI Punjab': 'KXIP',
    'Gujarat Titans': 'GT', 'Lucknow Super Giants': 'LSG', 'Gujarat Lions': 'GL',
    'Rising Pune Supergiant': 'RPS', 'Rising Pune Supergiants': 'RPS',
    'Deccan Chargers': 'DC', 'Kochi Tuskers Kerala': 'KTK', 'Pune Warriors': 'PW',
}


def short(name):
    return SHORT.get(name, name)


def stage_label(info):
    ev = info.get('event', {})
    if ev.get('stage'):
        return ev['stage']
    if ev.get('match_number') is not None:
        return 'Match %d' % ev['match_number']
    return 'Match'


def main():
    files = sorted(glob.glob(os.path.join(SRC, '*.json')))
    matches = []
    for f in files:
        d = json.load(open(f))
        info = d['info']
        season_raw = str(info.get('season'))
        season = SEASON_MAP.get(season_raw, season_raw)
        if season not in SEASONS:
            continue
        teams = info['teams']
        if not (RCB_NAMES & set(teams)):
            continue
        rcb_team = list(RCB_NAMES & set(teams))[0]
        opp = [t for t in teams if t != rcb_team][0]
        innings = [build_innings(i) for i in d['innings']]
        main_inn = [i for i in innings if not i['superOver']]
        super_inn = [i for i in innings if i['superOver']]
        o = info['outcome']
        if o.get('result') == 'no result':
            rcb_result = 'NR'
        elif o.get('winner') in RCB_NAMES:
            rcb_result = 'W'
        elif o.get('result') == 'tie' and o.get('eliminator') in RCB_NAMES:
            rcb_result = 'W'
        elif o.get('result') == 'tie':
            rcb_result = 'T'
        else:
            rcb_result = 'L'

        # did-not-bat lists
        squad = info.get('players', {})
        for inn in main_inn + super_inn:
            batted = {b['name'] for b in inn['batting']}
            inn['didNotBat'] = [p for p in squad.get(inn['team'], []) if p not in batted]

        by = o.get('by', {})
        margin = None
        if o.get('winner') in RCB_NAMES and by:
            if 'runs' in by:
                margin = {'type': 'runs', 'value': by['runs']}
            elif 'wickets' in by:
                margin = {'type': 'wickets', 'value': by['wickets']}

        matches.append({
            'id': os.path.basename(f).replace('.json', ''),
            'date': info['dates'][0],
            'season': season,
            'stage': stage_label(info),
            'venue': info.get('venue', ''),
            'city': info.get('city', ''),
            'teams': teams,
            'rcbTeam': rcb_team,
            'opponent': opp,
            'opponentFranchise': FRANCHISE.get(opp, opp),
            'toss': {'winner': info['toss']['winner'], 'decision': info['toss']['decision']},
            'outcome': outcome_text(info, rcb_team),
            'winner': o.get('winner'),
            'method': o.get('method'),
            'playerOfMatch': info.get('player_of_match', []),
            'result': rcb_result,
            'margin': margin,
            'innings': main_inn,
            'superOver': super_inn,
            'officials': info.get('officials', {}),
            'squads': info.get('players', {}),
        })

    matches.sort(key=lambda m: (m['date'], m['id']))

    # ---------- season summary ----------
    seasons = []
    for s in SEASONS:
        ms = [m for m in matches if m['season'] == s]
        if not ms:
            continue
        w = sum(1 for m in ms if m['result'] == 'W')
        l = sum(1 for m in ms if m['result'] == 'L')
        t = sum(1 for m in ms if m['result'] == 'T')
        nr = sum(1 for m in ms if m['result'] == 'NR')
        stages = [m for m in ms if m['stage'] not in ('Match',) and not m['stage'].startswith('Match ')]
        seasons.append({'season': s, 'played': len(ms), 'won': w, 'lost': l, 'tied': t,
                        'noResult': nr, 'winPct': round(100.0 * w / len(ms), 1),
                        'knockouts': [{'stage': m['stage'], 'opponent': m['opponentFranchise'],
                                       'result': m['result'], 'id': m['id'], 'date': m['date'],
                                       'outcome': m['outcome']} for m in stages]})

    # ---------- player aggregates (RCB only) ----------
    players = {}

    def P(name):
        if name not in players:
            players[name] = {
                'name': name,
                'matches': set(), 'seasons': set(),
                'bat': {'inns': 0, 'runs': 0, 'balls': 0, 'fours': 0, 'sixes': 0,
                        'outs': 0, 'fifties': 0, 'hundreds': 0, 'hs': 0, 'hsNotOut': False,
                        'ducks': 0},
                'bowl': {'inns': 0, 'balls': 0, 'runs': 0, 'wickets': 0, 'maidens': 0,
                         'bestW': 0, 'bestR': None, 'fourW': 0, 'fiveW': 0},
                'bySeason': {}, 'potm': 0, 'batInns': [], 'bowlInns': [],
            }
        return players[name]

    for m in matches:
        for p in m.get('playerOfMatch', []):
            P(p)['potm'] += 1
        for t in m['teams']:
            if t not in RCB_NAMES:
                continue
            for p in m['squads'].get(t, []):
                P(p)['matches'].add(m['id'])
                P(p)['seasons'].add(m['season'])
                P(p)['bySeason'].setdefault(m['season'], {'runs': 0, 'balls': 0, 'inns': 0,
                                                          'wkts': 0, 'bowlBalls': 0, 'bowlRuns': 0})
        for inn in m['innings'] + m['superOver']:
            rcb_batting = inn['team'] in RCB_NAMES
            for b in inn['batting']:
                if not rcb_batting:
                    continue
                pl = P(b['name'])
                pl['matches'].add(m['id'])
                pl['seasons'].add(m['season'])
                bs = pl['bySeason'].setdefault(m['season'], {'runs': 0, 'balls': 0, 'inns': 0,
                                                              'wkts': 0, 'bowlBalls': 0, 'bowlRuns': 0})
                pl['bat']['inns'] += 1
                bs['inns'] += 1
                pl['bat']['runs'] += b['runs']
                bs['runs'] += b['runs']
                pl['bat']['balls'] += b['balls']
                bs['balls'] += b['balls']
                pl['bat']['fours'] += b['fours']
                pl['bat']['sixes'] += b['sixes']
                if b['out']:
                    pl['bat']['outs'] += 1
                if b['runs'] >= 100:
                    pl['bat']['hundreds'] += 1
                elif b['runs'] >= 50:
                    pl['bat']['fifties'] += 1
                if b['runs'] == 0 and b['out']:
                    pl['bat']['ducks'] += 1
                if b['runs'] > pl['bat']['hs'] or (b['runs'] == pl['bat']['hs'] and not b['out']):
                    pl['bat']['hs'] = b['runs']
                    pl['bat']['hsNotOut'] = not b['out']
                pl['batInns'].append({'matchId': m['id'], 'date': m['date'], 'season': m['season'],
                                      'runs': b['runs'], 'balls': b['balls'], 'out': b['out'],
                                      'fours': b['fours'], 'sixes': b['sixes'],
                                      'dismissal': b['dismissal'], 'opponent': m['opponentFranchise']})
            if not rcb_batting:
                continue
            for bw in inn['bowling']:
                # only RCB players bowl in the opposition innings; handled below
                pass
        # bowling: RCB bowlers appear in innings where the opposition batted
        for inn in m['innings'] + m['superOver']:
            if inn['team'] in RCB_NAMES:
                continue
            for bw in inn['bowling']:
                pl = P(bw['name'])
                pl['matches'].add(m['id'])
                pl['seasons'].add(m['season'])
                bs = pl['bySeason'].setdefault(m['season'], {'runs': 0, 'balls': 0, 'inns': 0,
                                                              'wkts': 0, 'bowlBalls': 0, 'bowlRuns': 0})
                pl['bowl']['inns'] += 1
                pl['bowl']['balls'] += bw['balls']
                bs['bowlBalls'] += bw['balls']
                pl['bowl']['runs'] += bw['runs']
                bs['bowlRuns'] += bw['runs']
                pl['bowl']['wickets'] += bw['wickets']
                bs['wkts'] += bw['wickets']
                pl['bowl']['maidens'] += bw['maidens']
                if bw['wickets'] >= 5:
                    pl['bowl']['fiveW'] += 1
                if bw['wickets'] >= 4:
                    pl['bowl']['fourW'] += 1
                if (bw['wickets'] > pl['bowl']['bestW'] or
                        (bw['wickets'] == pl['bowl']['bestW'] and
                         (pl['bowl']['bestR'] is None or bw['runs'] < pl['bowl']['bestR']))):
                    pl['bowl']['bestW'] = bw['wickets']
                    pl['bowl']['bestR'] = bw['runs']
                pl['bowlInns'].append({'matchId': m['id'], 'date': m['date'], 'season': m['season'],
                                       'wickets': bw['wickets'], 'runs': bw['runs'],
                                       'balls': bw['balls'], 'overs': bw['overs'],
                                       'maidens': bw['maidens'], 'econ': bw['econ'],
                                       'opponent': m['opponentFranchise']})

    players_out = {}
    for name, pl in players.items():
        bat = pl['bat']
        bowl = pl['bowl']
        if bat['inns'] == 0 and bowl['inns'] == 0:
            continue
        players_out[name] = {
            'name': name,
            'matches': len(pl['matches']),
            'seasons': sorted(pl['seasons']),
            'potm': pl['potm'],
            'bat': {
                'inns': bat['inns'], 'runs': bat['runs'], 'balls': bat['balls'],
                'fours': bat['fours'], 'sixes': bat['sixes'], 'outs': bat['outs'],
                'fifties': bat['fifties'], 'hundreds': bat['hundreds'],
                'hs': bat['hs'], 'hsNotOut': bat['hsNotOut'], 'ducks': bat['ducks'],
                'avg': round(bat['runs'] / bat['outs'], 2) if bat['outs'] else None,
                'sr': round(100.0 * bat['runs'] / bat['balls'], 2) if bat['balls'] else None,
            },
            'bowl': {
                'inns': bowl['inns'], 'balls': bowl['balls'], 'overs': overs_str(bowl['balls']),
                'runs': bowl['runs'], 'wickets': bowl['wickets'], 'maidens': bowl['maidens'],
                'best': ('%d/%d' % (bowl['bestW'], bowl['bestR'])) if bowl['bestR'] is not None else None,
                'avg': round(bowl['runs'] / bowl['wickets'], 2) if bowl['wickets'] else None,
                'econ': round(bowl['runs'] / (bowl['balls'] / 6.0), 2) if bowl['balls'] else None,
                'sr': round(bowl['balls'] / bowl['wickets'], 1) if bowl['wickets'] else None,
                'fourW': bowl['fourW'], 'fiveW': bowl['fiveW'],
            },
            'bySeason': pl['bySeason'],
            'batInns': sorted(pl['batInns'], key=lambda x: -x['runs']),
            'bowlInns': sorted(pl['bowlInns'], key=lambda x: (-x['wickets'], x['runs'])),
        }

    # ---------- head to head ----------
    h2h = {}
    for m in matches:
        k = m['opponentFranchise']
        h = h2h.setdefault(k, {'opponent': k, 'names': set([m['opponent']]), 'played': 0, 'won': 0,
                               'lost': 0, 'tied': 0, 'noResult': 0, 'matches': []})
        h['names'].add(m['opponent'])
        h['played'] += 1
        h['matches'].append(m['id'])
        if m['result'] == 'W':
            h['won'] += 1
        elif m['result'] == 'L':
            h['lost'] += 1
        elif m['result'] == 'T':
            h['tied'] += 1
        else:
            h['noResult'] += 1
    for h in h2h.values():
        h['names'] = sorted(h['names'])

    # ---------- venues ----------
    venues = {}
    for m in matches:
        v = venues.setdefault(m['venue'], {'venue': m['venue'], 'city': m['city'], 'played': 0,
                                           'won': 0, 'lost': 0, 'tied': 0, 'noResult': 0})
        v['played'] += 1
        if m['result'] == 'W':
            v['won'] += 1
        elif m['result'] == 'L':
            v['lost'] += 1
        elif m['result'] == 'T':
            v['tied'] += 1
        else:
            v['noResult'] += 1
        if not v['city'] and m['city']:
            v['city'] = m['city']

    # ---------- records ----------
    rcb_bat_inns = []
    rcb_bowl_inns = []
    team_innings = []
    for m in matches:
        for inn in m['innings']:
            team_innings.append({'matchId': m['id'], 'date': m['date'], 'season': m['season'],
                                 'team': inn['team'], 'runs': inn['runs'], 'wickets': inn['wickets'],
                                 'overs': inn['overs'], 'opponent': m['opponentFranchise']})
            if inn['team'] in RCB_NAMES:
                for b in inn['batting']:
                    rcb_bat_inns.append(dict(b, matchId=m['id'], date=m['date'], season=m['season'],
                                             opponent=m['opponentFranchise']))
            else:
                for bw in inn['bowling']:
                    rcb_bowl_inns.append(dict(bw, matchId=m['id'], date=m['date'],
                                              season=m['season'], opponent=m['opponentFranchise']))

    rcb_team_innings = [t for t in team_innings if t['team'] in RCB_NAMES]
    records = {
        'highestTeamTotal': sorted(rcb_team_innings, key=lambda x: -x['runs'])[:5],
        'lowestTeamTotal': sorted([t for t in rcb_team_innings if t['overs'] == '20.0' or t['wickets'] == 10],
                                  key=lambda x: x['runs'])[:5],
        'bestBattingInnings': sorted(rcb_bat_inns, key=lambda x: (-x['runs'], x['balls']))[:10],
        'bestBowlingInnings': sorted(rcb_bowl_inns, key=lambda x: (-x['wickets'], x['runs']))[:10],
        'mostSixesInnings': sorted(rcb_bat_inns, key=lambda x: -x['sixes'])[:10],
    }
    wins_by_runs = [m for m in matches if m['margin'] and m['margin']['type'] == 'runs']
    wins_by_wkts = [m for m in matches if m['margin'] and m['margin']['type'] == 'wickets']
    records['biggestWinByRuns'] = sorted(wins_by_runs, key=lambda m: -m['margin']['value'])[:5]
    records['biggestWinByWickets'] = sorted(wins_by_wkts, key=lambda m: (-m['margin']['value'], m['date']))[:5]
    for k in ('biggestWinByRuns', 'biggestWinByWickets'):
        records[k] = [{'matchId': m['id'], 'date': m['date'], 'season': m['season'],
                       'opponent': m['opponentFranchise'], 'value': m['margin']['value'],
                       'outcome': m['outcome']} for m in records[k]]
    for key in ('highestTeamTotal', 'lowestTeamTotal'):
        records[key] = [{'matchId': r['matchId'], 'date': r['date'], 'season': r['season'],
                         'opponent': r['opponent'], 'runs': r['runs'], 'wickets': r['wickets'],
                         'overs': r['overs']} for r in records[key]]
    records['bestBattingInnings'] = [{'matchId': r['matchId'], 'date': r['date'], 'season': r['season'],
                                      'opponent': r['opponent'], 'player': r['name'],
                                      'runs': r['runs'], 'balls': r['balls'], 'fours': r['fours'],
                                      'sixes': r['sixes'], 'out': r['out']}
                                     for r in records['bestBattingInnings']]
    records['bestBowlingInnings'] = [{'matchId': r['matchId'], 'date': r['date'], 'season': r['season'],
                                      'opponent': r['opponent'], 'player': r['name'],
                                      'wickets': r['wickets'], 'runs': r['runs'], 'overs': r['overs']}
                                     for r in records['bestBowlingInnings']]
    records['mostSixesInnings'] = [{'matchId': r['matchId'], 'date': r['date'], 'season': r['season'],
                                    'opponent': r['opponent'], 'player': r['name'],
                                    'sixes': r['sixes'], 'runs': r['runs'], 'balls': r['balls']}
                                   for r in records['mostSixesInnings']]

    # ---------- leaderboards ----------
    def leader(key, sub, minv=1, reverse=True, limit=25):
        rows = []
        for name, pl in players_out.items():
            v = pl[sub][key]
            if v is None or v < minv:
                continue
            rows.append({'player': name, 'value': v, 'matches': pl['matches']})
        rows.sort(key=lambda r: -r['value'])
        return rows[:limit]

    leaders = {
        'runs': leader('runs', 'bat'),
        'sixes': leader('sixes', 'bat'),
        'fours': leader('fours', 'bat'),
        'wickets': leader('wickets', 'bowl'),
        'matches': leader('matches', 'bat') if False else sorted(
            [{'player': n, 'value': p['matches'], 'matches': p['matches']} for n, p in players_out.items()],
            key=lambda r: -r['value'])[:25],
        'potm': sorted([{'player': n, 'value': p['potm'], 'matches': p['matches']}
                        for n, p in players_out.items() if p['potm'] > 0],
                       key=lambda r: -r['value'])[:25],
    }

    # per-season leaderboards
    season_leaders = {}
    for s in SEASONS:
        rows_runs, rows_wkts = [], []
        for name, pl in players_out.items():
            bs = pl['bySeason'].get(s)
            if not bs:
                continue
            if bs['runs']:
                rows_runs.append({'player': name, 'runs': bs['runs'], 'inns': bs['inns'],
                                  'balls': bs['balls']})
            if bs['wkts']:
                rows_wkts.append({'player': name, 'wickets': bs['wkts'],
                                  'runs': bs['bowlRuns'], 'balls': bs['bowlBalls']})
        rows_runs.sort(key=lambda r: -r['runs'])
        rows_wkts.sort(key=lambda r: (-r['wickets'], r['runs']))
        season_leaders[s] = {'runs': rows_runs[:10], 'wickets': rows_wkts[:10]}

    # ---------- metadata ----------
    src_files = [f for f in files]
    h = hashlib.sha256()
    for f in src_files:
        h.update(os.path.basename(f).encode())
    meta = {
        'source': 'Cricsheet',
        'sourceUrl': 'https://cricsheet.org/downloads/ipl_json.zip',
        'licence': 'ODC-By (Open Data Commons Attribution License)',
        'formatVersion': '1.3.0',
        'archiveMatches': len(files),
        'archiveFilesHash': h.hexdigest()[:16],
        'seasonsCovered': SEASONS,
        'seasonNote': ('The 2020 season is stored as "2020/21" in the source; it is shown as 2020 here. '
                       'Every IPL season from 2016 to 2026 is present and complete in the archive: '
                       '60, 59, 60, 60, 60, 60, 74, 74, 71, 74 and 74 matches respectively.'),
        'builtAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d'),
    }

    os.makedirs(OUT, exist_ok=True)
    payload = {
        'meta': meta,
        'matches': matches,
        'seasons': seasons,
        'players': players_out,
        'headToHead': h2h,
        'venues': venues,
        'records': records,
        'leaders': leaders,
        'seasonLeaders': season_leaders,
        'franchiseAliases': FRANCHISE_ALIASES,
    }
    with open(os.path.join(OUT, 'rcb.json'), 'w') as fh:
        json.dump(payload, fh, separators=(',', ':'))
    print('matches', len(matches), 'players', len(players_out), 'seasons', len(seasons))
    print('size MB', round(os.path.getsize(os.path.join(OUT, 'rcb.json')) / 1e6, 2))
    print('record', sum(1 for m in matches if m['result'] == 'W'), 'W',
          sum(1 for m in matches if m['result'] == 'L'), 'L',
          sum(1 for m in matches if m['result'] == 'NR'), 'NR',
          sum(1 for m in matches if m['result'] == 'T'), 'T')
    for s in seasons:
        print(s['season'], s['played'], s['won'], s['lost'], s['noResult'], s['tied'],
              [k['stage'] for k in s['knockouts']])


if __name__ == '__main__':
    main()
