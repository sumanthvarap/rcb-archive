# RCB 2016 – 2026

Every Indian Premier League match Royal Challengers Bengaluru played from the 2016 season to the
2026 season, with a full scorecard for each one: both innings, every batter, every bowler. Plus a
season-by-season record, every player's numbers in RCB colours, the head-to-head record and the
record book.

The point of the project is that nothing is typed in by hand. Everything on the site is computed
from the **ball-by-ball record** published by [Cricsheet](https://cricsheet.org/downloads/), so the
figures hold up if anyone checks them.

- **163 matches** across **11 seasons** (2016–2026)
- **84 won, 78 lost, 1 no result**
- **108 players**, 23 opponents, 23 venues
- Full scorecards: batting with how each batter got out, bowling with overs, maidens, runs, wickets
  and economy, extras by type, fall of wickets, and the Super Over where there was one

## The question box

The front of the site is a question box. Type a question in plain words about any season, player,
opponent, venue or record inside the data and it answers:

> how many matches did RCB win in 2025?
> RCB vs Chennai Super Kings head to head
> Kohli runs in 2016
> best bowling figures
> record at Chinnaswamy

How it works, and why the numbers can be trusted:

1. The question is parsed into entities: a season, an opponent, a player, a venue, a stage, and a
   shape (a season summary, a head to head, a player's totals, a leaderboard, a record).
2. The figures are **computed in code from the same data** the scorecards are built from. The
   question box has no cricket knowledge of its own and never guesses.
3. If an `OPENAI_API_KEY` or a `GEMINI_API_KEY` is set, the model is handed those computed figures
   and asked to write the sentence. Its reply is thrown away if it contains any number that is not
   already in the computed set, so the model can phrase an answer but can never invent a score.
4. With no key the same answers are produced by a plain lookup over the same figures. The site does
   not advertise the difference.

Provider order: OpenAI (if `OPENAI_API_KEY`), then Gemini (if `GEMINI_API_KEY` or `GOOGLE_API_KEY`),
then the plain lookup. Optional overrides: `OPENAI_MODEL`, `GEMINI_MODEL`.

`npm test` runs 36 questions through the no-key path and checks the answers against the data.

## Running it

```bash
npm install
npm start            # http://localhost:3000
```

To rebuild the data from the raw Cricsheet files:

```bash
curl -o ipl_json.zip https://cricsheet.org/downloads/ipl_json.zip
unzip -q ipl_json.zip -d ipl
python3 build/build.py          # writes data/rcb.json
```

`build/build.py` reads every IPL match file, keeps the matches RCB played in 2016–2026, rebuilds
each innings delivery by delivery, and writes `data/rcb.json` with the matches, the season table,
the player aggregates, head to head, venues and the record book. The build checks itself: the sum of
the batters' runs plus extras has to equal the innings total, and the number of dismissals has to
equal the wickets.

## How the figures are worked out

| Figure | Rule |
| --- | --- |
| Batter's balls faced | every delivery except a wide (a no-ball still counts as a ball faced) |
| Batter's runs | runs off the bat only |
| Bowler's overs | deliveries excluding wides and no-balls |
| Bowler's runs conceded | runs off the bat, plus wides and no-balls; byes and leg byes are not charged |
| Bowler's wickets | bowled, caught, lbw, stumped, caught and bowled, hit wicket. Not run out, not retired hurt, not obstruction |
| Maiden | a completed over with no runs charged to the bowler |
| Strike rate | runs per 100 balls faced |
| Economy | runs conceded per over |

## The data

Source: **Cricsheet** — <https://cricsheet.org/downloads/> — the IPL archive of
1,243 match files, JSON format v1.3.0, downloaded for this build.
Licence: **ODC-By** (Open Data Commons Attribution License) —
<https://opendatacommons.org/licenses/by/1-0/>.

Every IPL season from 2016 to 2026 is present and complete in the archive: 60, 59, 60, 60, 60, 60,
74, 74, 71, 74 and 74 matches. Nothing has been filled in or estimated.

Worth knowing when you read the numbers:

- The 2020 season is stored in the source as `2020/21`. It is shown here as 2020.
- One match has no result: the 2019 fixture at Bengaluru that was washed out. It counts as played,
  with no win and no loss.
- One match was tied and decided by a Super Over (against Mumbai Indians in 2020). It is counted as
  a win, and the scorecard shows the Super Over separately.
- Two matches were decided on the D/L method; the result line says so.
- Kings XI Punjab is counted with Punjab Kings and Delhi Daredevils with Delhi Capitals in the head
  to head, because they are the same franchise. Match scorecards keep whatever name the source uses
  for that match.
- From 2023 the source lists impact substitutes in the team list, so a player's match count can
  include a match he was named in but did not bat or bowl.
- Player names are exactly as the source records them, which is why you see "V Kohli" rather than a
  full name.

## Structure

```
server.js              Express app and routes
lib/data.js            loads data/rcb.json once and indexes it
lib/views.js           every page, rendered as HTML on the server
lib/ask.js             the question box: parsing, computed answers, optional model phrasing
public/style.css       the whole design
public/app.js          the question box and the mobile menu, nothing else
build/build.py         builds data/rcb.json from the raw Cricsheet files
test/ask-test.js       36 questions checked against the data
data/rcb.json          the archive: matches, scorecards, aggregates
```

Node 18 or newer. The only dependency is Express. Charts are plain HTML and CSS bars drawn from the
same data, so there is no chart library and nothing to load from a CDN.

This is an independent archive. It is not affiliated with the IPL, the BCCI or Royal Challengers
Sports Pvt Ltd.
