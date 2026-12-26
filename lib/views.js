'use strict';

const D = require('./data');

/* ---------- small helpers ---------- */

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function fmtLongDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function n(v) {
  if (v === null || v === undefined || v === '') return '–';
  return String(v);
}

function pct(a, b) {
  if (!b) return '0%';
  return Math.round((100 * a) / b) + '%';
}

function resultTag(result) {
  const map = { W: ['win', 'Won'], L: ['loss', 'Lost'], NR: ['nr', 'No result'], T: ['tie', 'Tied'] };
  const [cls, label] = map[result] || ['nr', result];
  return `<span class="tag tag-${cls}">${label}</span>`;
}

/* ---------- charts (server-rendered SVG) ---------- */

function seasonChart(seasons) {
  const maxGames = Math.max(...seasons.map((s) => s.played));
  const rows = seasons.map((s) => {
    const w = (100 * s.won) / maxGames;
    const l = (100 * s.lost) / maxGames;
    const nr = (100 * s.noResult) / maxGames;
    return `<div class="bc-row">
      <span class="bc-lab">${esc(s.season)}</span>
      <span class="bc-track">
        <span class="bc-seg bc-win" style="width:${w.toFixed(2)}%"></span>
        <span class="bc-seg bc-loss" style="width:${l.toFixed(2)}%"></span>
        ${s.noResult ? `<span class="bc-seg bc-nr" style="width:${nr.toFixed(2)}%"></span>` : ''}
      </span>
      <span class="bc-val">${s.won}W ${s.lost}L${s.noResult ? ' ' + s.noResult + 'NR' : ''}</span>
    </div>`;
  }).join('');
  return `<div class="barchart" role="img" aria-label="Wins and losses by season">${rows}</div>
  <div class="chart-key"><span><i class="k-win"></i>Won</span><span><i class="k-loss"></i>Lost</span><span><i class="k-nr"></i>No result</span></div>`;
}

function hbarChart(rows, opts = {}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const body = rows.map((r) => `<div class="bc-row hbar">
      <span class="bc-lab">${esc(r.label)}</span>
      <span class="bc-track"><span class="bc-seg bc-gold" style="width:${((100 * r.value) / max).toFixed(2)}%"></span></span>
      <span class="bc-val">${esc(String(r.value))}${opts.suffix ? esc(opts.suffix) : ''}</span>
    </div>`).join('');
  return `<div class="barchart" role="img" aria-label="${esc(opts.aria || 'Bar chart')}">${body}</div>`;
}

/* ---------- layout ---------- */

const NAV = [
  ['/', 'Overview', 'home'],
  ['/matches', 'Matches', 'matches'],
  ['/seasons', 'Seasons', 'seasons'],
  ['/players', 'Players', 'players'],
  ['/records', 'Records', 'records'],
  ['/about', 'The data', 'about'],
];

function layout({ title, description, active, body, bodyClass = '' }) {
  const full = title ? `${title} · RCB 2016–2026` : 'RCB 2016–2026 · every match, every scorecard';
  const nav = NAV.map(([href, label, key]) =>
    `<a href="${href}" class="${active === key ? 'is-active' : ''}">${label}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description || 'Every Royal Challengers Bengaluru IPL match from 2016 to 2026, with full scorecards, player numbers and the win-loss record, built from the Cricsheet ball-by-ball data.')}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description || 'Every RCB IPL match 2016–2026, with full scorecards, player numbers and the record.')}">
<meta property="og:type" content="website">
<meta name="theme-color" content="#0b0b0c">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
</head>
<body class="${esc(bodyClass)}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="top-in">
    <a class="brand" href="/" aria-label="RCB archive home">
      <span class="crest"><b>RCB</b></span>
      <span class="brand-txt">
        <strong>Royal Challengers</strong>
        <em>Bengaluru</em>
        <small>2016 – 2026</small>
      </span>
    </a>
    <nav class="nav" id="nav">${nav}</nav>
    <button class="menu" id="menu" aria-expanded="false" aria-controls="nav">Menu</button>
  </div>
</header>
<main id="main">${body}</main>
<footer class="foot">
  <div class="foot-in">
    <div>
      <p class="foot-h">The data</p>
      <p>Every number on this site is computed from the <a href="https://cricsheet.org/downloads/" target="_blank" rel="noopener">Cricsheet</a> IPL ball-by-ball archive
      (${esc(D.meta.archiveMatches)} match files, format v${esc(D.meta.formatVersion)}), filtered to RCB matches from the 2016 to the 2026 season.
      Cricsheet is published under the <a href="https://opendatacommons.org/licenses/by/1-0/" target="_blank" rel="noopener">ODC-By</a> licence.</p>
    </div>
    <div>
      <p class="foot-h">About</p>
      <p>An independent archive. Not affiliated with the IPL, the BCCI or Royal Challengers Sports Pvt Ltd. Team and player names are used as the source data records them.</p>
    </div>
    <div>
      <p class="foot-h">Built</p>
      <p>A Node and Express site with a question box that answers from the same computed figures. <a href="/about">How it is put together</a>.</p>
    </div>
  </div>
  <div class="foot-bottom">
    <span>RCB 2016 – 2026 · an independent archive</span>
    <span class="by">Built by <a href="https://github.com/sumanthvarap" target="_blank" rel="noopener">Sumanth Varap</a></span>
  </div>
</footer>
<script src="/app.js" defer></script>
</body>
</html>`;
}

/* ---------- shared blocks ---------- */

function askBox(opts = {}) {
  const examples = opts.examples || [
    'How did RCB do in 2016?',
    'RCB vs Chennai Super Kings head to head',
    'Most sixes for RCB in a season',
    'Best bowling figures',
    'Record at Chinnaswamy',
    'Kohli runs in 2016',
  ];
  return `<form class="ask" id="ask" action="/ask" method="get" role="search">
    <label class="ask-label" for="q">Ask the archive</label>
    <div class="ask-row">
      <input id="q" name="q" type="text" autocomplete="off" placeholder="e.g. how many matches did RCB win in 2025?" aria-label="Ask a question about RCB 2016 to 2026">
      <button type="submit">Ask</button>
    </div>
    <div class="chips">${examples.map((e) => `<button type="button" class="chip" data-q="${esc(e)}">${esc(e)}</button>`).join('')}</div>
    <div class="ask-out" id="ask-out" hidden>
      <div class="ask-mode" id="ask-mode"></div>
      <div class="ask-answer" id="ask-answer"></div>
      <div class="ask-evidence" id="ask-evidence"></div>
    </div>
  </form>`;
}

function statStrip() {
  const t = D.totals;
  return `<div class="strip">
    <div class="stat"><b>${t.matches}</b><span>matches</span></div>
    <div class="stat"><b>${t.won}</b><span>won</span></div>
    <div class="stat"><b>${t.lost}</b><span>lost</span></div>
    <div class="stat"><b>${t.noResult}</b><span>no result</span></div>
    <div class="stat"><b>${t.seasons}</b><span>seasons</span></div>
    <div class="stat"><b>${D.titles.length}</b><span>${D.titles.length === 1 ? 'title' : 'titles'}</span></div>
  </div>`;
}

function matchRow(m) {
  const inns = m.innings.map((i) => `<span class="mr-score">${esc(i.team === m.rcbTeam ? 'RCB' : shortName(i.team))} ${i.runs}/${i.wickets}</span>`).join('');
  return `<a class="mrow" href="/match/${m.id}">
    <span class="mr-date">${fmtDate(m.date)}</span>
    <span class="mr-main">
      <span class="mr-opp">${esc(m.opponentFranchise)}</span>
      <span class="mr-stage">${esc(m.stage)} · ${esc(m.venue)}</span>
    </span>
    <span class="mr-scores">${inns}</span>
    ${resultTag(m.result)}
  </a>`;
}

const SHORT = {
  'Royal Challengers Bangalore': 'RCB',
  'Royal Challengers Bengaluru': 'RCB',
  'Mumbai Indians': 'MI',
  'Chennai Super Kings': 'CSK',
  'Kolkata Knight Riders': 'KKR',
  'Sunrisers Hyderabad': 'SRH',
  'Delhi Capitals': 'DC',
  'Delhi Daredevils': 'DD',
  'Rajasthan Royals': 'RR',
  'Punjab Kings': 'PBKS',
  'Kings XI Punjab': 'KXIP',
  'Gujarat Titans': 'GT',
  'Lucknow Super Giants': 'LSG',
  'Gujarat Lions': 'GL',
  'Rising Pune Supergiant': 'RPS',
  'Rising Pune Supergiants': 'RPS',
  'Deccan Chargers': 'DC',
};

function shortName(name) {
  return SHORT[name] || name;
}

/* ---------- pages ---------- */

function home() {
  const t = D.totals;
  const recent = D.matches.slice(-6).reverse();
  const topRuns = D.leaders.runs.slice(0, 6).map((r) => ({ label: r.player, value: r.value }));
  const seasonRows = D.seasons.map((s) => ({
    season: s.season,
    won: s.won,
    lost: s.lost,
    noResult: s.noResult,
    played: s.played,
  }));
  const titleLine = D.titles.length
    ? `Champions in ${D.titles.join(' and ')}.`
    : '';
  const lastFinal = D.finals[D.finals.length - 1];

  const body = `
  <section class="hero">
    <div class="hero-in">
      <p class="eyebrow">Indian Premier League · 2016 – 2026</p>
      <h1>Royal Challengers<br><span>Bengaluru</span></h1>
      <p class="lede">Every one of the ${t.matches} IPL matches RCB played across ${t.seasons} seasons, with the full scorecard for each one:
      both teams, every batter, every bowler. Built from the ball-by-ball record, so the numbers hold up if you check them.</p>
      <p class="hero-record">${t.won} won · ${t.lost} lost${t.noResult ? ` · ${t.noResult} no result` : ''}. ${esc(titleLine)}</p>
      ${askBox()}
      ${statStrip()}
    </div>
  </section>

  <section class="sec">
    <div class="sec-head">
      <h2>The record, season by season</h2>
      <p class="sec-note">Every season from 2016 to 2026 is in the data set. Wins in gold, losses below.</p>
    </div>
    <div class="panel">
      ${seasonChart(seasonRows)}
      <div class="finals">
        <p class="finals-h">Finals</p>
        ${D.finals.map((f) => `<a class="final ${f.result === 'W' ? 'final-w' : 'final-l'}" href="/match/${f.id}">
          <b>${esc(f.season)}</b><span>vs ${esc(f.opponent)}</span><em>${esc(f.outcome)}</em></a>`).join('')}
      </div>
    </div>
  </section>

  <section class="sec two">
    <div class="panel">
      <h2 class="panel-h">Most runs in RCB colours, 2016–2026</h2>
      ${hbarChart(topRuns, { labelW: 140, barMax: 240, aria: 'Runs by player' })}
      <p class="panel-note">Batting figures are RCB innings only. <a href="/players">All players</a></p>
    </div>
    <div class="panel">
      <h2 class="panel-h">Latest matches</h2>
      <div class="mlist">${recent.map(matchRow).join('')}</div>
      <p class="panel-note"><a href="/matches">All ${t.matches} matches</a></p>
    </div>
  </section>

  <section class="sec">
    <div class="sec-head">
      <h2>Where to look</h2>
    </div>
    <div class="tiles">
      <a class="tile" href="/matches"><b>${t.matches}</b><span>match scorecards</span><em>Both innings, every batter and bowler</em></a>
      <a class="tile" href="/players"><b>${t.players}</b><span>players</span><em>Runs, wickets and season splits</em></a>
      <a class="tile" href="/seasons"><b>${t.seasons}</b><span>seasons</span><em>Results, knockout runs, top performers</em></a>
      <a class="tile" href="/records"><b>${D.opponents.length}</b><span>opponents</span><em>Head to head, plus the record book</em></a>
    </div>
  </section>`;

  return layout({
    title: '',
    description: `Every RCB IPL match from 2016 to 2026: ${t.matches} full scorecards, ${t.won} wins, ${t.lost} losses, built from the Cricsheet ball-by-ball data.`,
    active: 'home',
    body,
  });
}

function matchesPage(query) {
  const season = query.season ? String(query.season) : '';
  const opponent = query.opponent ? String(query.opponent) : '';
  const result = query.result ? String(query.result) : '';
  let list = D.matches.slice();
  if (season) list = list.filter((m) => m.season === season);
  if (opponent) list = list.filter((m) => m.opponentFranchise === opponent);
  if (result) list = list.filter((m) => m.result === result);
  list.reverse();

  const seasonOpts = ['<option value="">All seasons</option>']
    .concat(D.seasons.map((s) => `<option value="${s.season}" ${season === s.season ? 'selected' : ''}>${s.season}</option>`)).join('');
  const oppOpts = ['<option value="">All opponents</option>']
    .concat(D.opponents.map((o) => `<option value="${esc(o.opponent)}" ${opponent === o.opponent ? 'selected' : ''}>${esc(o.opponent)}</option>`)).join('');
  const resOpts = [['', 'All results'], ['W', 'Won'], ['L', 'Lost'], ['NR', 'No result']]
    .map(([v, l]) => `<option value="${v}" ${result === v ? 'selected' : ''}>${l}</option>`).join('');

  const body = `
  <section class="sec page-head">
    <p class="eyebrow">Scorecards</p>
    <h1 class="h1">Every match</h1>
    <p class="lede">${list.length} match${list.length === 1 ? '' : 'es'}${season ? ' in ' + esc(season) : ''}${opponent ? ' against ' + esc(opponent) : ''}. Newest first.</p>
    <form class="filters" method="get" action="/matches">
      <select name="season" aria-label="Season">${seasonOpts}</select>
      <select name="opponent" aria-label="Opponent">${oppOpts}</select>
      <select name="result" aria-label="Result">${resOpts}</select>
      <button type="submit">Filter</button>
      ${season || opponent || result ? '<a class="clear" href="/matches">Clear</a>' : ''}
    </form>
  </section>
  <section class="sec">
    <div class="panel mlist">${list.length ? list.map(matchRow).join('') : '<p class="empty">No matches with those filters.</p>'}</div>
  </section>`;
  return layout({ title: 'Matches', active: 'matches', body, description: 'Every RCB IPL match from 2016 to 2026 with a full scorecard.' });
}

function inningsTable(inn, match) {
  const batRows = inn.batting.map((b) => `<tr>
      <td class="pname">${esc(b.name)}<span class="m-dis">${esc(b.dismissal)}</span></td>
      <td class="dismissal">${esc(b.dismissal)}</td>
      <td class="num">${b.runs}</td>
      <td class="num">${b.balls}</td>
      <td class="num">${b.fours}</td>
      <td class="num">${b.sixes}</td>
      <td class="num">${b.sr.toFixed(2)}</td>
    </tr>`).join('');
  const ex = inn.extras;
  const exParts = [ex.b ? `b ${ex.b}` : '', ex.lb ? `lb ${ex.lb}` : '', ex.w ? `w ${ex.w}` : '', ex.nb ? `nb ${ex.nb}` : '', ex.p ? `p ${ex.p}` : '']
    .filter(Boolean).join(', ');
  const bowlRows = inn.bowling.map((b) => `<tr>
      <td class="pname">${esc(b.name)}</td>
      <td class="num">${b.overs}</td>
      <td class="num">${b.maidens}</td>
      <td class="num">${b.runs}</td>
      <td class="num">${b.wickets}</td>
      <td class="num">${b.econ.toFixed(2)}</td>
    </tr>`).join('');
  const fow = inn.fow.map((f) => `<span><b>${f.wicket}-${f.score}</b> ${esc(f.batter)} (${f.over})</span>`).join('');
  const dnb = inn.didNotBat.length ? `<p class="dnb"><b>Did not bat</b> ${inn.didNotBat.map(esc).join(', ')}</p>` : '';
  const rr = inn.balls ? (inn.runs / (inn.balls / 6)).toFixed(2) : '–';
  return `<div class="inning">
    <div class="inning-head">
      <h3>${esc(inn.team)}</h3>
      <p class="inning-score"><b>${inn.runs}/${inn.wickets}</b> <span>(${inn.overs} ov, RR ${rr})</span></p>
    </div>
    <div class="tscroll">
      <table class="sc sc-bat">
        <thead><tr><th>Batter</th><th>How out</th><th class="num">R</th><th class="num">B</th><th class="num">4s</th><th class="num">6s</th><th class="num">SR</th></tr></thead>
        <tbody>${batRows}</tbody>
        <tfoot>
          <tr><td colspan="2">Extras${exParts ? ` (${exParts})` : ''}</td><td class="num">${inn.extrasTotal}</td><td colspan="4"></td></tr>
          <tr class="total"><td colspan="2">Total</td><td class="num">${inn.runs}</td><td class="num">${inn.overs} ov</td><td colspan="3">${inn.wickets} wicket${inn.wickets === 1 ? '' : 's'}</td></tr>
        </tfoot>
      </table>
    </div>
    ${dnb}
    ${fow ? `<p class="fow"><b>Fall of wickets</b> ${fow}</p>` : ''}
    <div class="tscroll">
      <table class="sc sc-bowl">
        <thead><tr><th>Bowler</th><th class="num">O</th><th class="num">M</th><th class="num">R</th><th class="num">W</th><th class="num">Econ</th></tr></thead>
        <tbody>${bowlRows}</tbody>
      </table>
    </div>
  </div>`;
}

function matchPage(m) {
  const idx = D.matches.findIndex((x) => x.id === m.id);
  const prev = idx > 0 ? D.matches[idx - 1] : null;
  const next = idx < D.matches.length - 1 ? D.matches[idx + 1] : null;
  const toss = `${esc(m.toss.winner)} won the toss and ${m.toss.decision === 'bat' ? 'batted' : 'bowled'}`;
  const scoreline = m.innings.map((i) => `<div class="sc-team ${i.team === m.rcbTeam ? 'is-rcb' : ''}">
      <span class="sct-name">${esc(i.team)}</span>
      <span class="sct-score">${i.runs}/${i.wickets}</span>
      <span class="sct-overs">${i.overs} ov</span>
    </div>`).join('');

  const body = `
  <section class="match-head">
    <div class="match-head-in">
      <p class="eyebrow"><a href="/matches?season=${esc(m.season)}">${esc(m.season)}</a> · ${esc(m.stage)} · ${fmtDate(m.date)}</p>
      <div class="scoreline">${scoreline}</div>
      <p class="result-line">${esc(m.outcome)}</p>
      <dl class="meta">
        <div><dt>Venue</dt><dd>${esc(m.venue)}${m.city && !m.venue.toLowerCase().includes(m.city.toLowerCase()) ? ', ' + esc(m.city) : ''}</dd></div>
        <div><dt>Toss</dt><dd>${toss}</dd></div>
        <div><dt>Player of the match</dt><dd>${m.playerOfMatch.length ? m.playerOfMatch.map(esc).join(', ') : '–'}</dd></div>
        <div><dt>Match</dt><dd>${esc(m.stage)}${m.method ? ' · ' + esc(m.method) + ' method' : ''}</dd></div>
      </dl>
    </div>
  </section>
  <section class="sec">
    <div class="panel scorecard">
      ${m.innings.map((i) => inningsTable(i, m)).join('')}
      ${m.superOver.length ? `<div class="superover"><h3 class="so-h">Super Over</h3>${m.superOver.map((i) => inningsTable(i, m)).join('')}</div>` : ''}
    </div>
    <div class="pager">
      ${prev ? `<a class="pg" href="/match/${prev.id}"><span>Previous</span><b>${esc(prev.opponentFranchise)} · ${fmtDate(prev.date)}</b></a>` : '<span></span>'}
      ${next ? `<a class="pg pg-next" href="/match/${next.id}"><span>Next</span><b>${esc(next.opponentFranchise)} · ${fmtDate(next.date)}</b></a>` : '<span></span>'}
    </div>
  </section>`;
  return layout({
    title: `RCB vs ${m.opponentFranchise}, ${fmtDate(m.date)}`,
    description: `${m.outcome} — full scorecard, ${m.venue}, ${fmtDate(m.date)}.`,
    active: 'matches',
    body,
    bodyClass: 'page-match',
  });
}

function seasonsPage() {
  const rows = D.seasons.map((s) => {
    const knocks = s.knockouts.length
      ? s.knockouts.map((k) => `<span class="knock ${k.result === 'W' ? 'knock-w' : 'knock-l'}">${esc(k.stage)} ${k.result === 'W' ? 'W' : k.result === 'L' ? 'L' : k.result}</span>`).join('')
      : '<span class="knock-none">–</span>';
    return `<tr>
      <td class="pname"><a href="/season/${s.season}">${s.season}</a></td>
      <td class="num">${s.played}</td>
      <td class="num">${s.won}</td>
      <td class="num">${s.lost}</td>
      <td class="num">${s.noResult || 0}</td>
      <td class="num">${s.winPct}%</td>
      <td class="knocks">${knocks}</td>
    </tr>`;
  }).join('');
  const body = `
  <section class="sec page-head">
    <p class="eyebrow">Season by season</p>
    <h1 class="h1">${D.totals.seasons} seasons</h1>
    <p class="lede">The league record for each season, and how far RCB went in each one. A season with no knockout line means they did not qualify.</p>
  </section>
  <section class="sec">
    <div class="panel">
      ${seasonChart(D.seasons)}
    </div>
  </section>
  <section class="sec">
    <div class="panel">
      <div class="tscroll">
        <table class="sc sc-list">
          <thead><tr><th>Season</th><th class="num">P</th><th class="num">W</th><th class="num">L</th><th class="num">NR</th><th class="num">Win %</th><th>Knockouts</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  </section>`;
  return layout({ title: 'Seasons', active: 'seasons', body, description: 'RCB season by season record, 2016 to 2026.' });
}

function seasonPage(season) {
  const s = D.seasons.find((x) => x.season === String(season));
  if (!s) return null;
  const list = D.matchesOfSeason(s.season).slice().reverse();
  const leaders = D.seasonLeaders[s.season] || { runs: [], wickets: [] };
  const runRows = leaders.runs.slice(0, 6).map((r) => ({ label: r.player, value: r.runs }));
  const wktRows = leaders.wickets.slice(0, 6).map((r) => ({ label: r.player, value: r.wickets }));
  const knocks = s.knockouts.map((k) => `<a class="final ${k.result === 'W' ? 'final-w' : 'final-l'}" href="/match/${k.id}">
      <b>${esc(k.stage)}</b><span>vs ${esc(k.opponent)}</span><em>${esc(k.outcome)}</em></a>`).join('');

  const body = `
  <section class="sec page-head">
    <p class="eyebrow"><a href="/seasons">Seasons</a> · IPL ${esc(s.season)}</p>
    <h1 class="h1">${esc(s.season)}</h1>
    <p class="lede">${s.played} matches: ${s.won} won, ${s.lost} lost${s.noResult ? `, ${s.noResult} no result` : ''}. Win rate ${s.winPct}%.</p>
    ${knocks ? `<div class="finals finals-inline">${knocks}</div>` : ''}
  </section>
  <section class="sec two">
    <div class="panel">
      <h2 class="panel-h">Most runs</h2>
      ${runRows.length ? hbarChart(runRows, { labelW: 140, barMax: 230, aria: 'Runs by player in ' + s.season }) : '<p class="empty">No batting data.</p>'}
    </div>
    <div class="panel">
      <h2 class="panel-h">Most wickets</h2>
      ${wktRows.length ? hbarChart(wktRows, { labelW: 140, barMax: 230, aria: 'Wickets by player in ' + s.season }) : '<p class="empty">No bowling data.</p>'}
    </div>
  </section>
  <section class="sec">
    <div class="sec-head"><h2>Matches</h2></div>
    <div class="panel mlist">${list.map(matchRow).join('')}</div>
  </section>`;
  return layout({ title: `IPL ${s.season}`, active: 'seasons', body, description: `RCB in IPL ${s.season}: ${s.played} matches, ${s.won} wins.` });
}

function playersPage() {
  const bat = D.players.filter((p) => p.bat.inns > 0)
    .sort((a, b) => b.bat.runs - a.bat.runs);
  const bowl = D.players.filter((p) => p.bowl.wickets > 0)
    .sort((a, b) => b.bowl.wickets - a.bowl.wickets);

  const batRows = bat.map((p) => `<tr>
      <td class="pname"><a href="/player/${p.slug}">${esc(p.name)}</a></td>
      <td class="num">${p.matches}</td>
      <td class="num">${p.bat.inns}</td>
      <td class="num">${p.bat.runs}</td>
      <td class="num">${p.bat.hs}${p.bat.hsNotOut ? '*' : ''}</td>
      <td class="num">${p.bat.avg === null ? '–' : p.bat.avg.toFixed(2)}</td>
      <td class="num">${p.bat.sr === null ? '–' : p.bat.sr.toFixed(2)}</td>
      <td class="num">${p.bat.fifties}</td>
      <td class="num">${p.bat.hundreds}</td>
      <td class="num">${p.bat.fours}</td>
      <td class="num">${p.bat.sixes}</td>
    </tr>`).join('');
  const bowlRows = bowl.map((p) => `<tr>
      <td class="pname"><a href="/player/${p.slug}">${esc(p.name)}</a></td>
      <td class="num">${p.matches}</td>
      <td class="num">${p.bowl.balls ? p.bowl.overs : 0}</td>
      <td class="num">${p.bowl.maidens}</td>
      <td class="num">${p.bowl.runs}</td>
      <td class="num">${p.bowl.wickets}</td>
      <td class="num">${n(p.bowl.best)}</td>
      <td class="num">${p.bowl.avg === null ? '–' : p.bowl.avg.toFixed(2)}</td>
      <td class="num">${p.bowl.econ === null ? '–' : p.bowl.econ.toFixed(2)}</td>
      <td class="num">${p.bowl.sr === null ? '–' : p.bowl.sr.toFixed(1)}</td>
    </tr>`).join('');

  const body = `
  <section class="sec page-head">
    <p class="eyebrow">Players</p>
    <h1 class="h1">${D.totals.players} players</h1>
    <p class="lede">Everyone who batted or bowled for RCB between 2016 and 2026, with their numbers in RCB colours only. Tap a name for the season-by-season split.</p>
  </section>
  <section class="sec">
    <div class="panel">
      <h2 class="panel-h">Batting</h2>
      <div class="tscroll">
        <table class="sc sc-list">
          <thead><tr><th>Player</th><th class="num">Mat</th><th class="num">Inns</th><th class="num">Runs</th><th class="num">HS</th><th class="num">Avg</th><th class="num">SR</th><th class="num">50</th><th class="num">100</th><th class="num">4s</th><th class="num">6s</th></tr></thead>
          <tbody>${batRows}</tbody>
        </table>
      </div>
      <p class="panel-note">Mat counts matches where the player is named in the RCB team list in the source; from 2023 the source also lists impact substitutes, so a handful of named appearances may not include a bat or a bowl.</p>
    </div>
  </section>
  <section class="sec">
    <div class="panel">
      <h2 class="panel-h">Bowling</h2>
      <div class="tscroll">
        <table class="sc sc-list">
          <thead><tr><th>Player</th><th class="num">Mat</th><th class="num">O</th><th class="num">M</th><th class="num">R</th><th class="num">W</th><th class="num">Best</th><th class="num">Avg</th><th class="num">Econ</th><th class="num">SR</th></tr></thead>
          <tbody>${bowlRows}</tbody>
        </table>
      </div>
    </div>
  </section>`;
  return layout({ title: 'Players', active: 'players', body, description: 'Every RCB player from 2016 to 2026 with runs, wickets and season splits.' });
}

function playerPage(p) {
  if (!p) return null;
  const seasons = Object.keys(p.bySeason).sort();
  const seasonRows = seasons.map((s) => {
    const b = p.bySeason[s];
    const avg = b.inns && b.runs ? null : null;
    return `<tr>
      <td class="pname"><a href="/season/${s}">${s}</a></td>
      <td class="num">${b.inns}</td>
      <td class="num">${b.runs}</td>
      <td class="num">${b.balls}</td>
      <td class="num">${b.balls ? ((100 * b.runs) / b.balls).toFixed(2) : '–'}</td>
      <td class="num">${b.wkts}</td>
      <td class="num">${b.bowlBalls ? (b.bowlBalls / 6).toFixed(1) : '–'}</td>
      <td class="num">${b.bowlRuns}</td>
    </tr>`;
  }).join('');

  const bestBat = p.batInns.slice(0, 5);
  const bestBowl = p.bowlInns.slice(0, 5);
  const batList = bestBat.map((i) => `<li><a href="/match/${i.matchId}">${i.runs}${i.out ? '' : '*'} <span>(${i.balls} balls)</span></a>
      <em>vs ${esc(i.opponent)}, ${fmtDate(i.date)}</em></li>`).join('');
  const bowlList = bestBowl.map((i) => `<li><a href="/match/${i.matchId}">${i.wickets}/${i.runs} <span>(${i.overs} ov)</span></a>
      <em>vs ${esc(i.opponent)}, ${fmtDate(i.date)}</em></li>`).join('');

  const body = `
  <section class="sec page-head">
    <p class="eyebrow"><a href="/players">Players</a> · RCB 2016–2026</p>
    <h1 class="h1">${esc(p.name)}</h1>
    <p class="lede">${p.matches} matches for RCB across ${p.seasons.length} season${p.seasons.length === 1 ? '' : 's'}${p.potm ? `, and ${p.potm} player-of-the-match award${p.potm === 1 ? '' : 's'}` : ''}.</p>
    <div class="pstats">
      <div class="pstat"><b>${p.bat.runs}</b><span>runs</span><em>${p.bat.inns} innings, HS ${p.bat.hs}${p.bat.hsNotOut ? '*' : ''}</em></div>
      <div class="pstat"><b>${p.bat.avg === null ? '–' : p.bat.avg.toFixed(2)}</b><span>batting average</span><em>${p.bat.sr === null ? '–' : p.bat.sr.toFixed(2)} strike rate</em></div>
      ${p.bowl.balls >= 60
    ? `<div class="pstat"><b>${p.bowl.wickets}</b><span>wickets</span><em>${p.bowl.inns} innings, best ${n(p.bowl.best)}</em></div>
         <div class="pstat"><b>${p.bowl.econ === null ? '–' : p.bowl.econ.toFixed(2)}</b><span>economy</span><em>${p.bowl.avg === null ? '–' : p.bowl.avg.toFixed(2)} average</em></div>`
    : `<div class="pstat"><b>${p.bat.sixes}</b><span>sixes</span><em>${p.bat.fours} fours</em></div>
         <div class="pstat"><b>${p.bat.hundreds}</b><span>hundreds</span><em>${p.bat.fifties} fifties</em></div>`}
    </div>
  </section>
  <section class="sec two">
    <div class="panel">
      <h2 class="panel-h">Best innings</h2>
      <ul class="best">${batList || '<li class="empty">No batting innings.</li>'}</ul>
    </div>
    <div class="panel">
      <h2 class="panel-h">Best bowling</h2>
      <ul class="best">${bowlList || '<li class="empty">No bowling innings.</li>'}</ul>
    </div>
  </section>
  <section class="sec">
    <div class="panel">
      <h2 class="panel-h">Season by season</h2>
      <div class="tscroll">
        <table class="sc sc-list">
          <thead><tr><th>Season</th><th class="num">Inns</th><th class="num">Runs</th><th class="num">Balls</th><th class="num">SR</th><th class="num">Wkts</th><th class="num">O</th><th class="num">Runs conceded</th></tr></thead>
          <tbody>${seasonRows}</tbody>
        </table>
      </div>
    </div>
  </section>`;
  return layout({ title: p.name, active: 'players', body, description: `${p.name} for RCB 2016-2026: ${p.bat.runs} runs, ${p.bowl.wickets} wickets.` });
}

function recordsPage() {
  const r = D.records;
  const h2hRows = D.opponents.map((o) => `<tr>
      <td class="pname">${esc(o.opponent)}</td>
      <td class="num">${o.played}</td>
      <td class="num">${o.won}</td>
      <td class="num">${o.lost}</td>
      <td class="num">${o.noResult || 0}</td>
      <td class="num">${pct(o.won, o.played)}</td>
    </tr>`).join('');
  const venueRows = D.venues.slice(0, 12).map((v) => `<tr>
      <td class="pname">${esc(v.venue)}</td>
      <td class="city">${esc(v.city || '')}</td>
      <td class="num">${v.played}</td>
      <td class="num">${v.won}</td>
      <td class="num">${v.lost}</td>
      <td class="num">${pct(v.won, v.played)}</td>
    </tr>`).join('');

  const list = (rows, fn) => `<ul class="rec">${rows.map(fn).join('')}</ul>`;

  const body = `
  <section class="sec page-head">
    <p class="eyebrow">The record book</p>
    <h1 class="h1">Records</h1>
    <p class="lede">Head to head against every opponent, the venues, and the best individual performances in RCB colours from 2016 to 2026.</p>
  </section>

  <section class="sec">
    <div class="panel">
      <h2 class="panel-h">Head to head</h2>
      <div class="tscroll">
        <table class="sc sc-list">
          <thead><tr><th>Opponent</th><th class="num">P</th><th class="num">W</th><th class="num">L</th><th class="num">NR</th><th class="num">Win %</th></tr></thead>
          <tbody>${h2hRows}</tbody>
        </table>
      </div>
      <p class="panel-note">Kings XI Punjab is counted with Punjab Kings, and Delhi Daredevils with Delhi Capitals, since they are the same franchise. Scorecards keep the name the source uses for that match.</p>
    </div>
  </section>

  <section class="sec two">
    <div class="panel">
      <h2 class="panel-h">Highest team totals</h2>
      ${list(r.highestTeamTotal, (x) => `<li><a href="/match/${x.matchId}"><b>${x.runs}/${x.wickets}</b> <span>vs ${esc(x.opponent)}</span></a><em>${fmtDate(x.date)} · ${esc(x.season)}</em></li>`)}
    </div>
    <div class="panel">
      <h2 class="panel-h">Best batting innings</h2>
      ${list(r.bestBattingInnings.slice(0, 6), (x) => `<li><a href="/match/${x.matchId}"><b>${x.runs}${x.out ? '' : '*'}</b> <span>${esc(x.player)}, ${x.balls} balls</span></a><em>vs ${esc(x.opponent)} · ${fmtDate(x.date)}</em></li>`)}
    </div>
  </section>

  <section class="sec two">
    <div class="panel">
      <h2 class="panel-h">Best bowling innings</h2>
      ${list(r.bestBowlingInnings.slice(0, 6), (x) => `<li><a href="/match/${x.matchId}"><b>${x.wickets}/${x.runs}</b> <span>${esc(x.player)}, ${x.overs} ov</span></a><em>vs ${esc(x.opponent)} · ${fmtDate(x.date)}</em></li>`)}
    </div>
    <div class="panel">
      <h2 class="panel-h">Biggest wins</h2>
      <p class="rec-sub">By runs</p>
      ${list(r.biggestWinByRuns.slice(0, 4), (x) => `<li><a href="/match/${x.matchId}"><b>${x.value} runs</b> <span>vs ${esc(x.opponent)}</span></a><em>${fmtDate(x.date)} · ${esc(x.season)}</em></li>`)}
      <p class="rec-sub">By wickets</p>
      ${list(r.biggestWinByWickets.slice(0, 3), (x) => `<li><a href="/match/${x.matchId}"><b>${x.value} wickets</b> <span>vs ${esc(x.opponent)}</span></a><em>${fmtDate(x.date)} · ${esc(x.season)}</em></li>`)}
    </div>
  </section>

  <section class="sec">
    <div class="panel">
      <h2 class="panel-h">Most sixes in an innings</h2>
      ${list(r.mostSixesInnings.slice(0, 6), (x) => `<li><a href="/match/${x.matchId}"><b>${x.sixes} sixes</b> <span>${esc(x.player)}, ${x.runs} off ${x.balls}</span></a><em>vs ${esc(x.opponent)} · ${fmtDate(x.date)}</em></li>`)}
    </div>
  </section>

  <section class="sec">
    <div class="panel">
      <h2 class="panel-h">Venues</h2>
      <div class="tscroll">
        <table class="sc sc-list">
          <thead><tr><th>Venue</th><th>City</th><th class="num">P</th><th class="num">W</th><th class="num">L</th><th class="num">Win %</th></tr></thead>
          <tbody>${venueRows}</tbody>
        </table>
      </div>
    </div>
  </section>`;
  return layout({ title: 'Records', active: 'records', body, description: 'RCB head to head, venues and best performances, 2016 to 2026.' });
}

function aboutPage() {
  const m = D.meta;
  const body = `
  <section class="sec page-head">
    <p class="eyebrow">The data</p>
    <h1 class="h1">Where the numbers come from</h1>
    <p class="lede">No number on this site is typed in by hand. Everything is computed from the ball-by-ball record of each match, then checked for internal consistency.</p>
  </section>
  <section class="sec two">
    <div class="panel prose">
      <h2 class="panel-h">Source</h2>
      <p><a href="https://cricsheet.org/downloads/" target="_blank" rel="noopener">Cricsheet</a> publishes every IPL match as a structured ball-by-ball file. The archive used here holds
      ${esc(m.archiveMatches)} IPL matches, format version ${esc(m.formatVersion)}, published under the
      <a href="https://opendatacommons.org/licenses/by/1-0/" target="_blank" rel="noopener">Open Data Commons Attribution licence (ODC-By)</a>.</p>
      <p>This site keeps the ${D.totals.matches} matches RCB played in the 2016 to 2026 seasons. Every IPL season in that span is present and complete in the archive
      (60, 59, 60, 60, 60, 60, 74, 74, 71, 74 and 74 matches), so there are no missing seasons and nothing has been filled in.</p>
      <h2 class="panel-h">How the figures are worked out</h2>
      <p>Each innings is rebuilt delivery by delivery: runs, balls faced, fours and sixes per batter; overs, maidens, runs conceded and wickets per bowler;
      extras by type; the fall of wickets. A bowler's over count excludes wides and no-balls, and a no-ball still counts as a ball faced by the batter, the same way a scorecard does it.
      Byes and leg byes are not charged to the bowler.</p>
      <p>Wickets credited to a bowler are bowled, caught, lbw, stumped, caught and bowled, and hit wicket. Run outs, retired hurt and obstruction are not.
      A retired hurt batter is not counted as a wicket.</p>
      <h2 class="panel-h">Things worth knowing</h2>
      <ul>
        <li>The 2020 season is stored in the source as "2020/21". It is shown here as 2020.</li>
        <li>One match has no result: the 2019 fixture at Bengaluru that was washed out. It is counted as played, with no win or loss.</li>
        <li>One match was tied and decided by a Super Over (against Mumbai Indians in 2020). It is counted as a win, and the scorecard shows the Super Over separately.</li>
        <li>Two matches were decided on the D/L method; the result line on those scorecards says so.</li>
        <li>Kings XI Punjab is counted with Punjab Kings and Delhi Daredevils with Delhi Capitals in the head to head, since they are the same franchise. Match scorecards keep the name the source gives that match.</li>
        <li>From 2023 the source lists impact substitutes in the team list, so a player's match count can include a match he was named in but did not bat or bowl.</li>
        <li>Player names are exactly as the source records them, so you will see "V Kohli" rather than a full name.</li>
      </ul>
      <h2 class="panel-h">The question box</h2>
      <p>The question box does not ask a language model for cricket facts. It reads the question, finds the figures in this data set, and answers with those figures.
      If a model is configured, it is given the computed figures and asked only to write the sentence; any answer that contains a number not in the computed set is thrown away
      and the plain answer is shown instead. So the answer is the same whether or not a model is switched on: it just reads better with one.</p>
      <h2 class="panel-h">Built with</h2>
      <p>Node.js and Express, no front-end framework. The charts are plain HTML and CSS bars drawn from the same data, so there is no chart library to load. The site is a single process, so the whole archive sits in memory.</p>
      <p>Built by <a href="https://github.com/sumanthvarap" target="_blank" rel="noopener">Sumanth Varap</a>. The code is at
      <a href="https://github.com/sumanthvarap/rcb-archive" target="_blank" rel="noopener">github.com/sumanthvarap/rcb-archive</a>.</p>
    </div>
    <div class="panel">
      <h2 class="panel-h">The set at a glance</h2>
      <ul class="facts">
        <li><b>${D.totals.matches}</b><span>matches</span></li>
        <li><b>${D.totals.seasons}</b><span>seasons, 2016–2026</span></li>
        <li><b>${D.totals.won}–${D.totals.lost}</b><span>won–lost${D.totals.noResult ? ', plus ' + D.totals.noResult + ' no result' : ''}</span></li>
        <li><b>${D.totals.players}</b><span>players</span></li>
        <li><b>${D.opponents.length}</b><span>opponents</span></li>
        <li><b>${D.totals.venues}</b><span>venues</span></li>
        <li><b>${D.titles.join(', ') || '–'}</b><span>seasons with the title</span></li>
        <li><b>${esc(m.builtAt)}</b><span>last built</span></li>
      </ul>
      <p class="panel-note">Source archive fingerprint ${esc(m.archiveFilesHash)}.</p>
    </div>
  </section>`;
  return layout({ title: 'The data', active: 'about', body, description: 'Where the RCB data comes from, how each figure is computed, and what the source does not cover.' });
}

function askPage({ question, answer, evidence, mode }) {
  const ev = evidence && evidence.length
    ? `<div class="ask-evidence"><p class="ae-h">Where this comes from</p><ul>${evidence.map((e) => `<li><a href="${esc(e.href)}">${esc(e.label)}</a></li>`).join('')}</ul></div>`
    : '';
  const body = `
  <section class="sec page-head">
    <p class="eyebrow">Ask the archive</p>
    <h1 class="h1">${esc(question || 'Ask a question')}</h1>
    <div class="panel ask-panel">
      <p class="answer">${esc(answer)}</p>
      ${ev}
      <p class="mode">${mode === 'model' ? 'Written by a model from the computed figures.' : 'Answered straight from the computed figures.'}</p>
    </div>
    ${askBox()}
  </section>`;
  return layout({ title: 'Answer', active: 'home', body });
}

module.exports = {
  esc,
  fmtDate,
  layout,
  home,
  matchesPage,
  matchPage,
  seasonsPage,
  seasonPage,
  playersPage,
  playerPage,
  recordsPage,
  aboutPage,
  askPage,
  seasonChart,
  hbarChart,
  shortName,
};
