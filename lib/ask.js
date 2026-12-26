'use strict';

/**
 * The question box.
 *
 * A question is parsed into entities (season, opponent, player, venue, stage) and
 * a shape (season summary, head to head, player totals, leaderboard, record...).
 * Every figure in the answer is computed from data/rcb.json here in code. A model,
 * if one is configured, is only allowed to rewrite the sentence: if its reply
 * contains a number that is not already in the computed set, the reply is thrown
 * away and the computed answer is shown instead.
 */

const D = require('./data');

const SEASON_MIN = 2016;
const SEASON_MAX = 2026;

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ---------------- entities ---------------- */

const OPPONENTS = [
  // strong aliases first
  ['chennai super kings', 'Chennai Super Kings'],
  ['super kings', 'Chennai Super Kings'],
  ['csk', 'Chennai Super Kings'],
  ['mumbai indians', 'Mumbai Indians'],
  ['mi', 'Mumbai Indians'],
  ['kolkata knight riders', 'Kolkata Knight Riders'],
  ['knight riders', 'Kolkata Knight Riders'],
  ['kkr', 'Kolkata Knight Riders'],
  ['sunrisers hyderabad', 'Sunrisers Hyderabad'],
  ['sunrisers', 'Sunrisers Hyderabad'],
  ['srh', 'Sunrisers Hyderabad'],
  ['delhi capitals', 'Delhi Capitals'],
  ['delhi daredevils', 'Delhi Capitals'],
  ['daredevils', 'Delhi Capitals'],
  ['dc', 'Delhi Capitals'],
  ['dd', 'Delhi Capitals'],
  ['rajasthan royals', 'Rajasthan Royals'],
  ['royals', 'Rajasthan Royals'],
  ['rr', 'Rajasthan Royals'],
  ['punjab kings', 'Punjab Kings'],
  ['kings xi punjab', 'Punjab Kings'],
  ['kings xi', 'Punjab Kings'],
  ['kxip', 'Punjab Kings'],
  ['pbks', 'Punjab Kings'],
  ['gujarat titans', 'Gujarat Titans'],
  ['titans', 'Gujarat Titans'],
  ['gt', 'Gujarat Titans'],
  ['lucknow super giants', 'Lucknow Super Giants'],
  ['super giants', 'Lucknow Super Giants'],
  ['lsg', 'Lucknow Super Giants'],
  ['gujarat lions', 'Gujarat Lions'],
  ['rising pune supergiant', 'Rising Pune Supergiant'],
  ['rising pune supergiants', 'Rising Pune Supergiant'],
  ['rps', 'Rising Pune Supergiant'],
  ['deccan chargers', 'Deccan Chargers'],
  // weak aliases (city only) last
  ['chennai', 'Chennai Super Kings'],
  ['mumbai', 'Mumbai Indians'],
  ['kolkata', 'Kolkata Knight Riders'],
  ['hyderabad', 'Sunrisers Hyderabad'],
  ['delhi', 'Delhi Capitals'],
  ['rajasthan', 'Rajasthan Royals'],
  ['jaipur', 'Rajasthan Royals'],
  ['punjab', 'Punjab Kings'],
  ['mohali', 'Punjab Kings'],
  ['lucknow', 'Lucknow Super Giants'],
  ['ahmedabad', 'Gujarat Titans'],
];

const PLAYER_ALIASES = {
  virat: 'V Kohli',
  kohli: 'V Kohli',
  'ab de villiers': 'AB de Villiers',
  abd: 'AB de Villiers',
  'de villiers': 'AB de Villiers',
  faf: 'F du Plessis',
  'du plessis': 'F du Plessis',
  plessis: 'F du Plessis',
  maxwell: 'GJ Maxwell',
  chahal: 'YS Chahal',
  siraj: 'Mohammed Siraj',
  padikkal: 'D Padikkal',
  patidar: 'RM Patidar',
  gayle: 'CH Gayle',
  'kl rahul': 'KL Rahul',
  watson: 'SR Watson',
  'dinesh karthik': 'KD Karthik',
  dk: 'KD Karthik',
  karthik: 'KD Karthik',
  salt: 'PD Salt',
  livingstone: 'LS Livingstone',
  hazlewood: 'JR Hazlewood',
  bhuvi: 'B Kumar',
  bhuvneshwar: 'B Kumar',
  starc: 'MA Starc',
  hetmyer: 'SO Hetmyer',
  'washington sundar': 'Washington Sundar',
  washington: 'Washington Sundar',
  suyash: 'Suyash Sharma',
  dayal: 'Yash Dayal',
  rasikh: 'Rasikh Salam',
  salam: 'Rasikh Salam',
  shepherd: 'R Shepherd',
  'tim david': 'TH David',
  jitesh: 'JM Sharma',
  krunal: 'KH Pandya',
  'krunal pandya': 'KH Pandya',
  'hardik': 'KH Pandya',
  stonis: 'MP Stoinis',
  stoinis: 'MP Stoinis',
  'de kock': 'Q de Kock',
  'faf du plessis': 'F du Plessis',
  'moeen': 'MM Ali',
  'moeen ali': 'MM Ali',
  'anuj rawat': 'Anuj Rawat',
  'shahbaz': 'Shahbaz Ahmed',
  'sachin baby': 'Sachin Baby',
  'mandeep': 'Mandeep Singh',
  'jadhav': 'KM Jadhav',
  'finch': 'AJ Finch',
  'mccullum': 'BB McCullum',
  'head': 'TM Head',
  'travis head': 'TM Head',
  'bethell': 'JG Bethell',
  'dube': 'S Dube',
  'shivam dube': 'S Dube',
  'lomror': 'MK Lomror',
  'prabhudessai': 'SS Prabhudessai',
  'negri': 'P Negi',
  'pawan negi': 'P Negi',
  'saini': 'Navdeep Saini',
  'navdeep saini': 'Navdeep Saini',
  'umesh': 'UT Yadav',
  'umesh yadav': 'UT Yadav',
  'pandey': 'MK Pandey',
  'manish pandey': 'MK Pandey',
  'klaasen': 'H Klaasen',
  'green': 'C Green',
  'cameron green': 'C Green',
  'jacks': 'WG Jacks',
  'will jacks': 'WG Jacks',
  'ferguson': 'LH Ferguson',
  'lockie': 'LH Ferguson',
  'prasidh': 'M Prasidh Krishna',
  'sundar': 'Washington Sundar',
  'pandya': 'KH Pandya',
  'wiese': 'D Wiese',
  'steyn': 'DW Steyn',
  'chris jordan': 'CJ Jordan',
  'jordan': 'CJ Jordan',
  'sachin': 'Sachin Baby',
  'rahul': 'KL Rahul',
  'bharat': 'KS Bharat',
  'jose': 'JM Sharma',
  'suyash sharma': 'Suyash Sharma',
};

const VENUE_ALIASES = [
  ['chinnaswamy', 'M Chinnaswamy Stadium, Bengaluru'],
  ['chinnaswamy stadium', 'M Chinnaswamy Stadium, Bengaluru'],
  ['bengaluru', 'M Chinnaswamy Stadium, Bengaluru'],
  ['bangalore', 'M Chinnaswamy Stadium, Bengaluru'],
  ['wankhede', 'Wankhede Stadium, Mumbai'],
  ['eden gardens', 'Eden Gardens, Kolkata'],
  ['chepauk', 'MA Chidambaram Stadium'],
  ['chidambaram', 'MA Chidambaram Stadium'],
  ['narendra modi', 'Narendra Modi Stadium, Ahmedabad'],
  ['motera', 'Narendra Modi Stadium, Ahmedabad'],
  ['dubai', 'Dubai International Cricket Stadium'],
  ['abu dhabi', 'Sheikh Zayed Stadium, Abu Dhabi'],
  ['sharjah', 'Sharjah Cricket Stadium'],
  ['dharamsala', 'Himachal Pradesh Cricket Association Stadium, Dharamsala'],
  ['dharamshala', 'Himachal Pradesh Cricket Association Stadium, Dharamsala'],
  ['kotla', 'Arun Jaitley Stadium'],
  ['arun jaitley', 'Arun Jaitley Stadium'],
  ['ekana', 'Bharat Ratna Shri Atal Bihari Vajpayee Ekana Cricket Stadium, Lucknow'],
  ['sawai mansingh', 'Sawai Mansingh Stadium, Jaipur'],
  ['rajiv gandhi', 'Rajiv Gandhi International Stadium, Uppal'],
  ['brabourne', 'Brabourne Stadium, Mumbai'],
  ['dy patil', 'Dr DY Patil Sports Academy, Navi Mumbai'],
  ['mohali', 'Punjab Cricket Association IS Bindra Stadium, Mohali, Chandigarh'],
  ['raipur', 'Shaheed Veer Narayan Singh International Stadium, Raipur'],
  ['indore', 'Holkar Cricket Stadium, Indore'],
  ['guwahati', 'Barsapara Cricket Stadium, Guwahati'],
  ['rajkot', 'Saurashtra Cricket Association Stadium, Rajkot'],
  ['pune', 'Maharashtra Cricket Association Stadium, Pune'],
];

const playerNameIndex = (() => {
  const bySurname = new Map();
  for (const p of D.players) {
    const parts = norm(p.name).split(' ');
    const surname = parts[parts.length - 1];
    if (!bySurname.has(surname)) bySurname.set(surname, []);
    bySurname.get(surname).push(p.name);
  }
  return bySurname;
})();

const STOP_WORDS = new Set(['head', 'final', 'record', 'series', 'season', 'seasons', 'team', 'teams', 'match', 'matches',
  'runs', 'run', 'wicket', 'wickets', 'sixes', 'fours', 'average', 'economy', 'score', 'best', 'most', 'total', 'wins',
  'losses', 'against', 'versus', 'playoffs', 'qualifier', 'eliminator', 'title', 'titles', 'champion', 'champions', 'venue',
  'ground', 'stadium', 'player', 'players', 'batting', 'bowling', 'innings', 'century', 'hundreds', 'fifties', 'dubai',
  'sharjah', 'seasonal', 'year', 'years', 'number', 'numbers', 'career', 'figures', 'spell', 'rate', 'stats']);

function parse(question) {
  const q = norm(question);
  const words = ' ' + q + ' ';
  const ctx = {
    q,
    seasons: [],
    opponent: null,
    opponentRaw: null,
    player: null,
    venue: null,
    stage: null,
    has: (re) => re.test(q),
  };

  const rangeMatch = q.match(/\b(20(?:1[6-9]|2[0-6]))\s*(?:to|through|till|until|-|–|—)\s*(20(?:1[6-9]|2[0-6]))\b/);
  const years = q.match(/\b20(?:1[6-9]|2[0-6])\b/g) || [];
  ctx.seasons = [...new Set(years.map(Number))].sort();
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (b > a && b - a >= 2) {
      ctx.range = [a, b];
      ctx.seasons = [];
    }
  }

  // stage
  if (/\bfinal\b/.test(q)) ctx.stage = 'Final';
  else if (/qualifier\s*1/.test(q)) ctx.stage = 'Qualifier 1';
  else if (/qualifier\s*2/.test(q)) ctx.stage = 'Qualifier 2';
  else if (/eliminator/.test(q)) ctx.stage = 'Eliminator';
  else if (/\bplay ?offs?\b/.test(q)) ctx.stage = 'playoffs';

  // opponent
  for (const [alias, team] of OPPONENTS) {
    const re = new RegExp('\\b' + alias.replace(/ /g, '\\s+') + '\\b');
    if (re.test(q)) {
      ctx.opponent = team;
      ctx.opponentRaw = alias;
      break;
    }
  }
  // "RCB vs X" style: if the alias is only a city and the question also names a venue, prefer the venue reading
  const venueByCity = VENUE_ALIASES.find(([a]) => new RegExp('\\b' + a + '\\b').test(q));
  if (ctx.opponent && venueByCity && !/\b(vs|versus|against|head to head|beat|beaten|lost to|won against|record against)\b/.test(q)) {
    ctx.opponent = null;
  }

  // venue
  if (/\b(at|in|record at|venue|ground)\b/.test(q) || /record at/.test(q)) {
    for (const [alias, venue] of VENUE_ALIASES) {
      if (new RegExp('\\b' + alias.replace(/ /g, '\\s+') + '\\b').test(q)) {
        ctx.venue = venue;
        break;
      }
    }
  }
  if (!ctx.venue && /\bvenue|ground|stadium\b/.test(q)) {
    for (const [alias, venue] of VENUE_ALIASES) {
      if (new RegExp('\\b' + alias.replace(/ /g, '\\s+') + '\\b').test(q)) {
        ctx.venue = venue;
        break;
      }
    }
  }

  // player: full names first, then aliases, then a unique surname
  const forNames = q.replace(/head to head/g, 'h2h').replace(/\bvs\b/g, 'versus');
  for (const p of D.players) {
    if (forNames.includes(norm(p.name))) {
      ctx.player = p.name;
      break;
    }
  }
  if (!ctx.player) {
    for (const [alias, full] of Object.entries(PLAYER_ALIASES)) {
      if (new RegExp('\\b' + alias.replace(/ /g, '\\s+') + '\\b').test(forNames) && D.playerByName(full)) {
        ctx.player = full;
        break;
      }
    }
  }
  if (!ctx.player) {
    for (const w of forNames.split(' ')) {
      if (w.length < 4 || STOP_WORDS.has(w)) continue;
      const cands = playerNameIndex.get(w);
      if (cands && cands.length === 1) {
        ctx.player = cands[0];
        break;
      }
    }
  }
  return ctx;
}

/* ---------------- formatting ---------------- */

function fmtDate(iso) {
  const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${M[m - 1]} ${y}`;
}

function matchLink(m) {
  return { label: `RCB vs ${m.opponentFranchise}, ${fmtDate(m.date)}`, href: `/match/${m.id}` };
}

function playerLink(name) {
  const p = D.playerByName(name);
  return p ? { label: name, href: `/player/${p.slug}` } : null;
}

function filtered(ctx) {
  let list = D.matches.slice();
  if (ctx.seasons.length) list = list.filter((m) => ctx.seasons.includes(Number(m.season)));
  if (ctx.opponent) list = list.filter((m) => m.opponentFranchise === ctx.opponent);
  if (ctx.venue) list = list.filter((m) => m.venue === ctx.venue);
  return list;
}

function tally(list) {
  return {
    played: list.length,
    won: list.filter((m) => m.result === 'W').length,
    lost: list.filter((m) => m.result === 'L').length,
    noResult: list.filter((m) => m.result === 'NR').length,
    tied: list.filter((m) => m.result === 'T').length,
  };
}

function recordSentence(t) {
  let s = `${t.played} matches: ${t.won} won, ${t.lost} lost`;
  if (t.tied) s += `, ${t.tied} tied`;
  if (t.noResult) s += `, ${t.noResult} no result`;
  return s + '.';
}

function answer({ intent, headline, lines = [], evidence = [], data = {} }) {
  const numbers = new Set();
  const collect = (v) => {
    if (v == null) return;
    if (typeof v === 'number') numbers.add(String(v));
    else if (typeof v === 'string') {
      (v.match(/\d+(?:\.\d+)?/g) || []).forEach((x) => numbers.add(x));
    } else if (Array.isArray(v)) v.forEach(collect);
    else if (typeof v === 'object') Object.values(v).forEach(collect);
  };
  collect(headline);
  collect(lines);
  collect(data);
  const text = [headline, ...lines].filter(Boolean).join(' ');
  return { intent, headline, lines, text, evidence: evidence.filter(Boolean), numbers: [...numbers] };
}

/* ---------------- intents ---------------- */

function seasonSummary(season) {
  const s = D.seasons.find((x) => x.season === String(season));
  if (!s) return null;
  const list = D.matchesOfSeason(s.season);
  const t = tally(list);
  const lines = [];
  const evidence = [{ label: `IPL ${s.season}`, href: `/season/${s.season}` }];
  if (s.knockouts.length) {
    const last = s.knockouts[s.knockouts.length - 1];
    const knocks = s.knockouts.map((k) => `${k.stage} vs ${k.opponent} ${k.result === 'W' ? 'won' : k.result === 'L' ? 'lost' : 'no result'}`).join(', ');
    lines.push(`In the knockouts: ${knocks}.`);
    evidence.push({ label: `${last.stage}, ${s.season}`, href: `/match/${last.id}` });
  } else {
    lines.push(`They did not reach the knockouts in ${s.season}.`);
  }
  const top = (D.seasonLeaders[s.season] || {}).runs || [];
  if (top.length) {
    const t1 = top[0];
    lines.push(`Leading run scorer: ${t1.player} with ${t1.runs} runs in ${t1.inns} innings.`);
    evidence.push(playerLink(t1.player));
  }
  const wk = (D.seasonLeaders[s.season] || {}).wickets || [];
  if (wk.length) {
    const w1 = wk[0];
    lines.push(`Leading wicket taker: ${w1.player} with ${w1.wickets} wickets.`);
    evidence.push(playerLink(w1.player));
  }
  return answer({
    intent: 'season',
    headline: `In IPL ${s.season} RCB played ${recordSentence(t)} That is a ${s.winPct}% win rate.`,
    lines,
    evidence,
    data: { season: s.season, played: s.played, won: s.won, lost: s.lost, noResult: s.noResult, winPct: s.winPct },
  });
}

function overallRecord() {
  const t = tally(D.matches);
  const best = D.seasons.slice().sort((a, b) => b.won - a.won || a.lost - b.lost)[0];
  const worst = D.seasons.slice().sort((a, b) => a.won - b.won || b.lost - a.lost)[0];
  const lines = [
    `Their best season by wins was ${best.season} (${best.won} wins, ${best.lost} losses), and their leanest was ${worst.season} (${worst.won} wins, ${worst.lost} losses).`,
  ];
  if (D.titles.length) lines.push(`They finished champions in ${D.titles.join(' and ')}.`);
  return answer({
    intent: 'overall',
    headline: `From 2016 to 2026 RCB played ${recordSentence(t)}`,
    lines,
    evidence: [{ label: 'Season by season', href: '/seasons' }],
    data: { ...t, best: best.season, worst: worst.season },
  });
}

function headToHead(ctx) {
  const list = filtered(ctx);
  const t = tally(list);
  const scope = ctx.seasons.length ? ` in ${ctx.seasons.join(', ')}` : ' from 2016 to 2026';
  const lines = [];
  const evidence = [{ label: `Head to head against ${ctx.opponent}`, href: `/records` }];
  const wins = list.filter((m) => m.result === 'W');
  const losses = list.filter((m) => m.result === 'L');
  const byRuns = wins.filter((m) => m.margin && m.margin.type === 'runs').sort((a, b) => b.margin.value - a.margin.value);
  if (byRuns.length) {
    const big = byRuns[0];
    lines.push(`The biggest of those wins was by ${big.margin.value} runs on ${fmtDate(big.date)}.`);
    evidence.push(matchLink(big));
  }
  const last = list.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (last) {
    lines.push(`The most recent meeting was on ${fmtDate(last.date)}: ${last.outcome}.`);
    evidence.push(matchLink(last));
  }
  const lastWin = wins.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (lastWin && last && lastWin.id !== last.id) {
    lines.push(`Last time they beat ${ctx.opponent} was ${fmtDate(lastWin.date)}.`);
  }
  return answer({
    intent: 'h2h',
    headline: `Against ${ctx.opponent}${scope} RCB have played ${recordSentence(t)}`,
    lines,
    evidence,
    data: { opponent: ctx.opponent, ...t },
  });
}

function playerCareer(name, metric) {
  const p = D.playerByName(name);
  const ev = [playerLink(name)];
  const batting = !metric || metric === 'bat' || metric === 'both';
  const bowling = !metric || metric === 'bowl' || metric === 'both';
  const lines = [];
  let headline;
  if (metric === 'bowl') {
    headline = `${name} took ${p.bowl.wickets} wickets for RCB from 2016 to 2026, in ${p.bowl.inns} innings, at an average of ${p.bowl.avg === null ? 'no average' : p.bowl.avg} and an economy of ${p.bowl.econ === null ? 'no economy' : p.bowl.econ}.`;
    if (p.bowl.best) lines.push(`Best figures in an innings: ${p.bowl.best}.`);
    if (p.bowl.maidens) lines.push(`${p.bowl.maidens} maiden overs in all.`);
  } else if (metric === 'bat') {
    headline = `${name} scored ${p.bat.runs} runs for RCB from 2016 to 2026, in ${p.bat.inns} innings, at ${p.bat.avg === null ? 'no average' : p.bat.avg} with a strike rate of ${p.bat.sr === null ? 'no rate' : p.bat.sr}.`;
    lines.push(`Highest score ${p.bat.hs}${p.bat.hsNotOut ? ' not out' : ''}, with ${p.bat.hundreds} hundreds and ${p.bat.fifties} fifties, ${p.bat.fours} fours and ${p.bat.sixes} sixes.`);
  } else {
    const batPart = p.bat.inns
      ? `${p.bat.runs} runs in ${p.bat.inns} innings at ${p.bat.avg === null ? 'no average' : p.bat.avg}`
      : 'no innings with the bat';
    const bowlPart = p.bowl.balls
      ? `${p.bowl.wickets} wickets at ${p.bowl.econ === null ? 'no economy' : p.bowl.econ} an over`
      : 'no overs with the ball';
    headline = `${name} played ${p.matches} matches for RCB between 2016 and 2026: ${batPart}, and ${bowlPart}.`;
    if (p.bat.hs) lines.push(`Highest score ${p.bat.hs}${p.bat.hsNotOut ? ' not out' : ''}${p.bowl.best ? `; best bowling ${p.bowl.best}` : ''}.`);
  }
  if (p.potm) lines.push(`Player of the match ${p.potm} time${p.potm === 1 ? '' : 's'}.`);
  const bestInn = p.batInns[0];
  if (bestInn && batting) {
    lines.push(`His best knock was ${bestInn.runs}${bestInn.out ? '' : '*'} off ${bestInn.balls} balls against ${bestInn.opponent} on ${fmtDate(bestInn.date)}.`);
    ev.push({ label: `That innings`, href: `/match/${bestInn.matchId}` });
  }
  return answer({ intent: 'player', headline, lines, evidence: ev, data: { name, matches: p.matches, bat: p.bat, bowl: p.bowl } });
}

function playerSeason(name, season, metric) {
  const p = D.playerByName(name);
  const b = p.bySeason[String(season)];
  if (!b) {
    return answer({
      intent: 'player-season',
      headline: `${name} did not appear in the RCB side in the ${season} season in this data set.`,
      lines: [`Seasons he played for RCB: ${p.seasons.join(', ')}.`],
      evidence: [playerLink(name)],
      data: { name, season },
    });
  }
  const sr = b.balls ? ((100 * b.runs) / b.balls).toFixed(2) : null;
  const econ = b.bowlBalls ? (b.bowlRuns / (b.bowlBalls / 6)).toFixed(2) : null;
  const lines = [];
  const ev = [playerLink(name), { label: `IPL ${season}`, href: `/season/${season}` }];
  let headline;
  if (metric === 'bowl') {
    headline = `${name} took ${b.wkts} wickets in IPL ${season}${b.bowlBalls ? `, conceding ${b.bowlRuns} runs in ${(b.bowlBalls / 6).toFixed(1)} overs (economy ${econ})` : ''}.`;
  } else if (b.inns === 0) {
    headline = `${name} did not bat for RCB in IPL ${season}${b.wkts ? `, but took ${b.wkts} wickets` : ''}.`;
  } else {
    headline = `${name} scored ${b.runs} runs in ${b.inns} innings in IPL ${season}, off ${b.balls} balls at a strike rate of ${sr}.`;
    if (b.wkts) lines.push(`He also took ${b.wkts} wickets in the season.`);
  }
  const leaderRows = ((D.seasonLeaders[String(season)] || {}).runs || []);
  const rank = leaderRows.findIndex((r) => r.player === name);
  if (rank === 0) lines.push('That was the highest runs tally for RCB that season.');
  else if (rank > 0 && rank < 5) lines.push(`That was the ${['second', 'third', 'fourth', 'fifth'][rank - 1]}-highest runs tally for RCB that season.`);
  const best = p.batInns.find((i) => i.season === String(season));
  if (best) {
    lines.push(`His best innings of the season: ${best.runs}${best.out ? '' : '*'} off ${best.balls} balls against ${best.opponent} on ${fmtDate(best.date)}.`);
    ev.push({ label: 'That innings', href: `/match/${best.matchId}` });
  }
  return answer({ intent: 'player-season', headline, lines, evidence: ev, data: { name, season, ...b, sr, econ } });
}

const LEADER_METRIC = [
  [/most runs|top run|leading run|highest run|run scorer|most run/, 'runs'],
  [/most six/, 'sixes'],
  [/most four/, 'fours'],
  [/most wicket|top wicket|leading wicket|highest wicket/, 'wickets'],
  [/player of the match|man of the match|potm/, 'potm'],
  [/most matches|most games|most appearances/, 'matches'],
  [/economy/, 'economy'],
  [/best average|batting average/, 'average'],
  [/strike rate/, 'strikeRate'],
];

function leaderboard(ctx, kind) {
  const season = ctx.seasons.length === 1 ? String(ctx.seasons[0]) : null;
  let rows;
  let label;
  const evidence = [];
  if (season) {
    const sl = D.seasonLeaders[season] || { runs: [], wickets: [] };
    if (kind === 'runs') {
      rows = sl.runs.slice(0, 5).map((r) => ({ player: r.player, value: r.runs }));
      label = `runs in IPL ${season}`;
    } else if (kind === 'wickets') {
      rows = sl.wickets.slice(0, 5).map((r) => ({ player: r.player, value: r.wickets }));
      label = `wickets in IPL ${season}`;
    } else {
      // sixes / fours / potm by season: compute from innings
      const agg = new Map();
      for (const m of D.matchesOfSeason(season)) {
        for (const inn of m.innings) {
          if (inn.team !== m.rcbTeam) continue;
          for (const b of inn.batting) {
            const cur = agg.get(b.name) || 0;
            agg.set(b.name, cur + (kind === 'sixes' ? b.sixes : kind === 'fours' ? b.fours : 0));
          }
        }
      }
      if (kind === 'potm') {
        const pm = new Map();
        for (const m of D.matchesOfSeason(season)) for (const p of m.playerOfMatch) pm.set(p, (pm.get(p) || 0) + 1);
        rows = [...pm.entries()].map(([player, value]) => ({ player, value }));
      } else {
        rows = [...agg.entries()].map(([player, value]) => ({ player, value }));
      }
      rows.sort((a, b) => b.value - a.value);
      rows = rows.slice(0, 5);
      label = `${kind === 'potm' ? 'player-of-the-match awards' : kind} in IPL ${season}`;
    }
    evidence.push({ label: `IPL ${season}`, href: `/season/${season}` });
  } else if (kind === 'economy' || kind === 'average' || kind === 'strikeRate') {
    rows = D.players
      .filter((p) => (kind === 'economy' ? p.bowl.balls >= 120 : p.bat.inns >= 20))
      .map((p) => ({
        player: p.name,
        value: kind === 'economy' ? p.bowl.econ : kind === 'average' ? p.bat.avg : p.bat.sr,
      }))
      .filter((r) => r.value !== null && r.value !== undefined)
      .sort((a, b) => a.value - b.value)
      .slice(0, 5);
    label = kind === 'economy'
      ? 'economy rate (at least 120 balls bowled)'
      : kind === 'average' ? 'batting average (at least 20 innings)' : 'strike rate (at least 20 innings)';
    evidence.push({ label: 'Player numbers', href: '/players' });
  } else {
    rows = (D.leaders[kind] || []).slice(0, 5).map((r) => ({ player: r.player, value: r.value }));
    label = { runs: 'runs', sixes: 'sixes', fours: 'fours', wickets: 'wickets', potm: 'player-of-the-match awards', matches: 'matches' }[kind];
    evidence.push({ label: 'Player numbers', href: '/players' });
  }
  rows = rows.filter((r) => r.value > 0);
  if (!rows.length) return null;
  const top = rows[0];
  const rest = rows.slice(1).map((r) => `${r.player} (${r.value})`).join(', ');
  const lines = [];
  if (rest) lines.push(`Behind him: ${rest}.`);
  rows.slice(0, 3).forEach((r) => evidence.push(playerLink(r.player)));
  const lower = kind === 'economy' || kind === 'average';
  return answer({
    intent: 'leaderboard',
    headline: `${lower ? 'Best' : 'Most'} ${label}: ${top.player} with ${top.value}.`,
    lines,
    evidence,
    data: { rows, label },
  });
}

function venueRecord(ctx) {
  const v = D.venues.find((x) => x.venue === ctx.venue);
  if (!v) return null;
  const list = filtered(ctx);
  const t = tally(list);
  const lines = [];
  const ev = [{ label: 'Venues', href: '/records' }];
  const top = list.slice().sort((a, b) => {
    const score = (m) => Math.max(...m.innings.map((i) => i.runs));
    return score(b) - score(a);
  })[0];
  if (top) {
    const bestInn = top.innings.slice().sort((a, b) => b.runs - a.runs)[0];
    lines.push(`Highest total there: ${bestInn.runs}/${bestInn.wickets} by ${bestInn.team} on ${fmtDate(top.date)}.`);
    ev.push(matchLink(top));
  }
  return answer({
    intent: 'venue',
    headline: `At ${v.venue} RCB have played ${recordSentence(t)}`,
    lines,
    evidence: ev,
    data: { venue: v.venue, ...t },
  });
}

function stageMatches(ctx) {
  let list = D.matches.slice();
  if (ctx.seasons.length) list = list.filter((m) => ctx.seasons.includes(Number(m.season)));
  if (ctx.stage === 'playoffs') list = list.filter((m) => !/^Match /.test(m.stage) && m.stage !== 'Match');
  else list = list.filter((m) => m.stage === ctx.stage);
  if (ctx.opponent) list = list.filter((m) => m.opponentFranchise === ctx.opponent);
  if (!list.length) return null;
  list = list.sort((a, b) => (a.date < b.date ? 1 : -1));
  const t = tally(list);
  const evidence = list.slice(0, 3).map(matchLink);
  let headline;
  let lines;
  if (ctx.stage === 'playoffs') {
    headline = `RCB have played ${list.length} knockout matches${ctx.seasons.length ? ' in ' + ctx.seasons.join(', ') : ''}: ${t.won} won, ${t.lost} lost.`;
    lines = list.slice(0, 5).map((m) => `${m.season} ${m.stage}: ${m.outcome}.`);
  } else {
    const first = list[0];
    headline = `${first.stage}${ctx.seasons.length ? ' in ' + ctx.seasons.join(', ') : ''}: ${first.outcome}, ${fmtDate(first.date)}.`;
    lines = list.slice(1, 5).map((m) => `${m.season}: ${m.outcome}, ${fmtDate(m.date)}.`);
  }
  return answer({ intent: 'stage', headline, lines, evidence, data: { ...t, count: list.length } });
}

function recordIntent(kind, ctx) {
  const season = ctx.seasons.length === 1 ? String(ctx.seasons[0]) : null;
  const inSeason = (rows) => (season ? rows.filter((r) => r.season === season) : rows);
  const ev = [{ label: 'Record book', href: '/records' }];
  if (kind === 'best-bowling') {
    let rows = inSeason(D.records.bestBowlingInnings);
    if (ctx.player) rows = rows.filter((r) => r.player === ctx.player);
    if (!rows.length) return null;
    const r = rows[0];
    ev.unshift({ label: 'That match', href: `/match/${r.matchId}` }, playerLink(r.player));
    return answer({
      intent: 'record',
      headline: `Best bowling figures${season ? ' in IPL ' + season : ' for RCB since 2016'}: ${r.player}, ${r.wickets}/${r.runs} against ${r.opponent} on ${fmtDate(r.date)}.`,
      lines: rows.slice(1, 3).map((x) => `Next best: ${x.player} ${x.wickets}/${x.runs} vs ${x.opponent}, ${fmtDate(x.date)}.`),
      evidence: ev,
      data: { rows: rows.slice(0, 5) },
    });
  }
  if (kind === 'best-batting') {
    let rows = inSeason(D.records.bestBattingInnings);
    if (ctx.player) rows = rows.filter((r) => r.player === ctx.player);
    if (!rows.length) return null;
    const r = rows[0];
    ev.unshift({ label: 'That match', href: `/match/${r.matchId}` }, playerLink(r.player));
    return answer({
      intent: 'record',
      headline: `Highest individual score${season ? ' in IPL ' + season : ' for RCB since 2016'}: ${r.player}, ${r.runs}${r.out ? '' : '*'} off ${r.balls} balls against ${r.opponent} on ${fmtDate(r.date)}.`,
      lines: rows.slice(1, 3).map((x) => `Next: ${x.player} ${x.runs}${x.out ? '' : '*'} off ${x.balls} vs ${x.opponent}, ${fmtDate(x.date)}.`),
      evidence: ev,
      data: { rows: rows.slice(0, 5) },
    });
  }
  if (kind === 'sixes-innings') {
    const rows = inSeason(D.records.mostSixesInnings);
    if (!rows.length) return null;
    const r = rows[0];
    ev.unshift({ label: 'That match', href: `/match/${r.matchId}` }, playerLink(r.player));
    return answer({
      intent: 'record',
      headline: `Most sixes in an innings${season ? ' in IPL ' + season : ''}: ${r.player} hit ${r.sixes} sixes against ${r.opponent} on ${fmtDate(r.date)}, making ${r.runs} off ${r.balls} balls.`,
      lines: rows.slice(1, 3).map((x) => `Next: ${x.player} ${x.sixes} sixes vs ${x.opponent}, ${fmtDate(x.date)}.`),
      evidence: ev,
      data: { rows: rows.slice(0, 5) },
    });
  }
  if (kind === 'team-total') {
    const rows = inSeason(D.records.highestTeamTotal);
    if (!rows.length) return null;
    const r = rows[0];
    ev.unshift({ label: 'That match', href: `/match/${r.matchId}` });
    return answer({
      intent: 'record',
      headline: `Highest RCB total${season ? ' in IPL ' + season : ''}: ${r.runs}/${r.wickets} against ${r.opponent} on ${fmtDate(r.date)}.`,
      lines: rows.slice(1, 3).map((x) => `Next: ${x.runs}/${x.wickets} vs ${x.opponent}, ${fmtDate(x.date)}.`),
      evidence: ev,
      data: { rows: rows.slice(0, 5) },
    });
  }
  if (kind === 'biggest-win') {
    const byRuns = inSeason(D.records.biggestWinByRuns);
    const byWkts = inSeason(D.records.biggestWinByWickets);
    if (!byRuns.length && !byWkts.length) return null;
    const r = byRuns[0];
    const w = byWkts[0];
    const lines = [];
    if (w) lines.push(`Biggest win by wickets: ${w.value} wickets against ${w.opponent} on ${fmtDate(w.date)}.`);
    if (r) ev.unshift({ label: 'That match', href: `/match/${r.matchId}` });
    return answer({
      intent: 'record',
      headline: `RCB's biggest win by runs${season ? ' in IPL ' + season : ' since 2016'}: by ${r.value} runs against ${r.opponent} on ${fmtDate(r.date)}.`,
      lines,
      evidence: ev,
      data: { rows: [r, w].filter(Boolean) },
    });
  }
  return null;
}

function titles() {
  const lines = D.finals.map((f) => `${f.season} final: ${f.outcome}.`);
  const evidence = D.finals.slice(-3).map((f) => ({ label: `${f.season} final`, href: `/match/${f.id}` }));
  return answer({
    intent: 'titles',
    headline: D.titles.length
      ? `RCB have won the IPL title ${D.titles.length === 1 ? 'once' : D.titles.length === 2 ? 'twice' : D.titles.length + ' times'} between 2016 and 2026: ${D.titles.join(' and ')}.`
      : 'RCB did not win the title between 2016 and 2026 in this data set.',
    lines,
    evidence,
    data: { titles: D.titles, finals: D.finals },
  });
}

function hundreds(ctx) {
  const rows = [];
  for (const p of D.players) {
    for (const i of p.batInns) {
      if (i.runs >= 100 && (!ctx.player || p.name === ctx.player) && (!ctx.seasons.length || ctx.seasons.includes(Number(i.season)))) {
        rows.push({ player: p.name, ...i });
      }
    }
  }
  rows.sort((a, b) => b.runs - a.runs);
  if (!rows.length) {
    return answer({
      intent: 'hundreds',
      headline: 'No RCB batter scored a hundred in that slice of the data.',
      lines: [],
      evidence: [{ label: 'Record book', href: '/records' }],
      data: {},
    });
  }
  const byPlayer = new Map();
  rows.forEach((r) => byPlayer.set(r.player, (byPlayer.get(r.player) || 0) + 1));
  const top = [...byPlayer.entries()].sort((a, b) => b[1] - a[1])[0];
  return answer({
    intent: 'hundreds',
    headline: `RCB batters scored ${rows.length} hundreds between 2016 and 2026${ctx.seasons.length ? ' in ' + ctx.seasons.join(', ') : ''}, and ${top[0]} has the most with ${top[1]}.`,
    lines: rows.slice(0, 5).map((r) => `${r.player} ${r.runs}${r.out ? '' : '*'} off ${r.balls} balls vs ${r.opponent}, ${fmtDate(r.date)}.`),
    evidence: rows.slice(0, 3).map((r) => ({ label: `${r.player} ${r.runs}`, href: `/match/${r.matchId}` })),
    data: { count: rows.length, rows: rows.slice(0, 10) },
  });
}

function playerLeaderRunsTotal(ctx) {
  // "how many runs did X score in total / in 2019"
  if (!ctx.player) return null;
  const p = D.playerByName(ctx.player);
  if (ctx.seasons.length === 1) return playerSeason(ctx.player, ctx.seasons[0], 'bat');
  return playerCareer(ctx.player, 'bat');
}

function aggregate(ctx) {
  const list = filtered(ctx);
  if (!list.length) return null;
  let runs = 0; let wickets = 0; let sixes = 0; let fours = 0; let balls = 0; let ballsBowled = 0;
  for (const m of list) {
    for (const inn of m.innings) {
      if (inn.team === m.rcbTeam) {
        runs += inn.runs;
        balls += inn.balls;
        for (const b of inn.batting) { sixes += b.sixes; fours += b.fours; }
      } else {
        ballsBowled += inn.balls;
        for (const b of inn.bowling) wickets += b.wickets;
      }
    }
  }
  const scope = ctx.seasons.length ? ' in ' + ctx.seasons.join(', ') : ' from 2016 to 2026';
  return answer({
    intent: 'aggregate',
    headline: `In ${list.length} matches${scope} RCB scored ${runs} runs, hit ${sixes} sixes and ${fours} fours, and took ${wickets} wickets.`,
    lines: [`That is ${(runs / list.length).toFixed(1)} runs a match and ${(wickets / list.length).toFixed(1)} wickets a match.`],
    evidence: [{ label: 'Matches', href: '/matches' }],
    data: { matches: list.length, runs, sixes, fours, wickets, balls, ballsBowled },
  });
}

function bestSeason() {
  const ranked = D.seasons.slice().sort((a, b) => (b.won - b.lost) - (a.won - a.lost) || b.won - a.won);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  const mostWins = ranked.slice().sort((a, b) => b.won - a.won)[0];
  return answer({
    intent: 'best-season',
    headline: `RCB's strongest season by win-loss difference was ${best.season}, with ${best.won} wins and ${best.lost} losses in ${best.played} matches.`,
    lines: [
      `Their weakest was ${worst.season}: ${worst.won} wins, ${worst.lost} losses.`,
      `The most wins in a single season came in ${mostWins.season}, with ${mostWins.won}.`,
    ],
    evidence: [{ label: 'Season by season', href: '/seasons' }, { label: `IPL ${best.season}`, href: `/season/${best.season}` }],
    data: { best: best.season, worst: worst.season },
  });
}

function playerVsOpponent(ctx) {
  const p = D.playerByName(ctx.player);
  if (!p) return null;
  const inns = p.batInns.filter((i) => i.opponent === ctx.opponent && (!ctx.seasons.length || ctx.seasons.includes(Number(i.season))));
  const bowls = p.bowlInns.filter((i) => i.opponent === ctx.opponent && (!ctx.seasons.length || ctx.seasons.includes(Number(i.season))));
  const runs = inns.reduce((a, i) => a + i.runs, 0);
  const outs = inns.filter((i) => i.out).length;
  const balls = inns.reduce((a, i) => a + i.balls, 0);
  const wkts = bowls.reduce((a, i) => a + i.wickets, 0);
  const conceded = bowls.reduce((a, i) => a + i.runs, 0);
  const bballs = bowls.reduce((a, i) => a + i.balls, 0);
  const best = inns.slice().sort((a, b) => b.runs - a.runs)[0];
  const lines = [];
  if (balls) lines.push(`He faced ${balls} balls against them at a strike rate of ${((100 * runs) / balls).toFixed(2)}.`);
  if (bballs) lines.push(`With the ball: ${wkts} wickets at ${(conceded / (bballs / 6)).toFixed(2)} an over.`);
  if (best) lines.push(`Best innings against them: ${best.runs}${best.out ? '' : '*'} off ${best.balls} balls on ${fmtDate(best.date)}.`);
  return answer({
    intent: 'player-vs-opponent',
    headline: `${p.name} against ${ctx.opponent}${ctx.seasons.length ? ' in ' + ctx.seasons.join(', ') : ''}: ${runs} runs in ${inns.length} innings${outs ? ' at an average of ' + (runs / outs).toFixed(2) : ''}${bballs ? `, and ${wkts} wickets` : ''}.`,
    lines,
    evidence: [playerLink(p.name), best ? { label: 'That innings', href: `/match/${best.matchId}` } : null, { label: 'Head to head', href: '/records' }],
    data: { player: p.name, opponent: ctx.opponent, runs, inns: inns.length, outs, balls, wkts, conceded, bballs },
  });
}

function fallback(question) {
  return answer({
    intent: 'fallback',
    headline: `I could not place that one against the archive. I can answer questions about the ${D.totals.matches} RCB matches from 2016 to 2026: any season, any opponent, any player in the data, the venues, the knockouts and the record book.`,
    lines: [
      'Try: "how did RCB do in 2025", "RCB vs CSK head to head", "Kohli runs in 2016", "most sixes in a season", "best bowling figures", "record at Chinnaswamy".',
    ],
    evidence: [{ label: 'All matches', href: '/matches' }, { label: 'Record book', href: '/records' }],
    data: {},
  });
}

/* ---------------- the resolver ---------------- */

function compute(question) {
  const ctx = parse(question);
  const q = ctx.q;
  const has = (re) => re.test(q);

  // records that are asked about directly, before anything else
  if (has(/best bowling|best figures|best spell|best bowl/)) {
    const r = recordIntent('best-bowling', ctx);
    if (r) return r;
  }
  if (has(/best batting|highest individual|highest score|biggest innings|most runs in an innings|highest innings/)) {
    const r = recordIntent('best-batting', ctx);
    if (r) return r;
  }
  if (has(/most sixes in an innings|most sixes in a match|sixes in an innings/)) {
    const r = recordIntent('sixes-innings', ctx);
    if (r) return r;
  }
  if (has(/highest total|highest team total|biggest total|highest score by the team|most runs in a match/)) {
    const r = recordIntent('team-total', ctx);
    if (r) return r;
  }
  if (has(/biggest win|largest win|biggest margin|bige?st victory/)) {
    const r = recordIntent('biggest-win', ctx);
    if (r) return r;
  }

  // aggregate totals for the side
  if (has(/how many (sixes|fours|runs|wickets|hundreds|fifties)/) && !ctx.player && !ctx.opponent) {
    const r = aggregate(ctx);
    if (r) return r;
  }

  // best / worst season
  if (has(/best season|worst season|best year|worst year|strongest season/)) {
    return bestSeason(ctx);
  }

  // player against a named opponent
  if (ctx.player && ctx.opponent) {
    const r = playerVsOpponent(ctx);
    if (r) return r;
  }

  // a player with a bowling question
  if (ctx.player) {
    const wantsBowl = has(/\bwicket|\bbowl|economy|maiden|figures\b/);
    const wantsBat = has(/\brun|\bbat|average|strike rate|six|four|hundred|centur|fifty|score/);
    if (ctx.seasons.length === 1) return playerSeason(ctx.player, ctx.seasons[0], wantsBowl && !wantsBat ? 'bowl' : 'both');
    if (wantsBowl && !wantsBat) return playerCareer(ctx.player, 'bowl');
    if (wantsBat && !wantsBowl) return playerCareer(ctx.player, 'bat');
    return playerCareer(ctx.player, 'both');
  }

  // leaderboards
  if (has(/most|top|leading|highest|best/)) {
    for (const [re, kind] of LEADER_METRIC) {
      if (re.test(q)) {
        const r = leaderboard(ctx, kind);
        if (r) return r;
      }
    }
  }

  // hundred / fifty counts
  if (has(/hundred|centur/)) return hundreds(ctx);

  // head to head
  if (ctx.opponent) return headToHead(ctx);

  // venue
  if (ctx.venue) {
    const r = venueRecord(ctx);
    if (r) return r;
  }

  // knockouts / a named stage
  if (ctx.stage) {
    const r = stageMatches(ctx);
    if (r) return r;
  }

  // season summary
  if (ctx.seasons.length === 1) {
    const r = seasonSummary(ctx.seasons[0]);
    if (r) return r;
  }
  if (ctx.seasons.length > 1) {
    const parts = ctx.seasons.map((s) => D.seasons.find((x) => x.season === String(s))).filter(Boolean);
    const t = parts.reduce((a, s) => ({ played: a.played + s.played, won: a.won + s.won, lost: a.lost + s.lost, noResult: a.noResult + s.noResult }), { played: 0, won: 0, lost: 0, noResult: 0 });
    return answer({
      intent: 'multi-season',
      headline: `Across ${ctx.seasons.join(', ')} RCB played ${recordSentence(t)}`,
      lines: parts.map((s) => `${s.season}: ${s.played} matches, ${s.won} won, ${s.lost} lost${s.noResult ? ', ' + s.noResult + ' no result' : ''}.`),
      evidence: [{ label: 'Seasons', href: '/seasons' }],
      data: { seasons: ctx.seasons, ...t },
    });
  }

  // titles
  if (has(/champion|title|trophy|won the ipl/)) return titles();

  // overall record
  if (has(/record|how many matches|how many games|how many wins|win loss|won and lost|overall/)) return overallRecord();

  return fallback(question);
}

/* ---------------- optional model phrasing ---------------- */

function modelConfig() {
  if (process.env.OPENAI_API_KEY) {
    return { provider: 'openai', key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || 'gpt-4o-mini' };
  }
  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
    return { provider: 'gemini', key: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY, model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' };
  }
  return null;
}

const SYSTEM = 'You write short answers about cricket from figures you are given. Use only the figures in the FACTS. '
  + 'Never introduce a number that is not in the FACTS, never estimate, never round a figure into a new one, and never add facts from your own knowledge. '
  + 'Write two or three plain sentences in British English. No headings, no lists, no markdown.';

function prompt(question, facts) {
  return `QUESTION: ${question}\n\nFACTS:\n${JSON.stringify({ headline: facts.headline, lines: facts.lines }, null, 1)}\n\nRewrite the facts as a direct answer to the question.`;
}

async function askModel(question, facts) {
  const cfg = modelConfig();
  if (!cfg) return null;
  const body = cfg.provider === 'openai'
    ? {
      model: cfg.model,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt(question, facts) }],
      temperature: 0.2,
      max_tokens: 220,
    }
    : {
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt(question, facts) }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
    };
  const url = cfg.provider === 'openai'
    ? 'https://api.openai.com/v1/chat/completions'
    : `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent?key=${cfg.key}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: cfg.provider === 'openai'
        ? { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` }
        : { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const text = cfg.provider === 'openai'
      ? json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content
      : json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts
        && json.candidates[0].content.parts.map((p) => p.text || '').join('');
    return text ? String(text).trim() : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function numbersIn(text) {
  return (String(text).match(/\d+(?:\.\d+)?/g) || []).map((x) => x.replace(/^0+(?=\d)/, ''));
}

function safeModelText(text, facts) {
  if (!text) return null;
  const allowed = new Set(facts.numbers.map((x) => x.replace(/^0+(?=\d)/, '')));
  const found = numbersIn(text);
  for (const f of found) {
    if (!allowed.has(f)) return null;
  }
  // reject anything that looks like a list, a heading or a citation
  if (/[#*_]{1,}/.test(text)) return null;
  if (text.split(/[.!?]/).filter((s) => s.trim()).length > 5) return null;
  return text;
}

async function answerQuestion(question) {
  const facts = compute(question || '');
  const cfg = modelConfig();
  let mode = 'computed';
  let text = facts.text;
  if (cfg) {
    const raw = await askModel(question, facts);
    const safe = safeModelText(raw, facts);
    if (safe) {
      text = safe;
      mode = 'model';
    }
  }
  return {
    question,
    answer: text,
    headline: facts.headline,
    lines: facts.lines,
    evidence: facts.evidence,
    intent: facts.intent,
    mode,
  };
}

module.exports = { answerQuestion, compute, parse, modelConfig };
