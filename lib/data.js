'use strict';

const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'rcb.json');

const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

const matches = raw.matches.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
const byId = new Map(matches.map((m) => [m.id, m]));

function slugify(name) {
  return String(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const playerList = Object.values(raw.players);
const playersBySlug = new Map();
for (const p of playerList) {
  let slug = slugify(p.name);
  let n = 2;
  while (playersBySlug.has(slug)) slug = slugify(p.name) + '-' + n++;
  p.slug = slug;
  playersBySlug.set(slug, p);
}

// order players by runs then wickets, so the players page reads like a squad list
playerList.sort((a, b) => (b.bat.runs - a.bat.runs) || (b.bowl.wickets - a.bowl.wickets) || a.name.localeCompare(b.name));

const opponents = Object.values(raw.headToHead).sort((a, b) => b.played - a.played);
const venues = Object.values(raw.venues).sort((a, b) => b.played - a.played);

const seasonList = raw.seasons.slice().sort((a, b) => (a.season < b.season ? -1 : 1));

const totals = {
  matches: matches.length,
  won: matches.filter((m) => m.result === 'W').length,
  lost: matches.filter((m) => m.result === 'L').length,
  noResult: matches.filter((m) => m.result === 'NR').length,
  tied: matches.filter((m) => m.result === 'T').length,
  seasons: seasonList.length,
  players: playerList.length,
  venues: venues.length,
  first: matches[0],
  last: matches[matches.length - 1],
};

// titles: seasons where RCB won the final
const finals = matches.filter((m) => /final/i.test(m.stage) && !/qualifier/i.test(m.stage));
const titles = finals.filter((m) => m.result === 'W').map((m) => m.season).sort();
const finalsPlayed = finals.map((m) => ({ season: m.season, id: m.id, result: m.result, outcome: m.outcome, date: m.date, opponent: m.opponentFranchise }));

function matchesOfSeason(season) {
  return matches.filter((m) => m.season === String(season));
}

function playerByName(name) {
  return playerList.find((p) => p.name === name) || null;
}

module.exports = {
  raw,
  meta: raw.meta,
  matches,
  byId,
  seasons: seasonList,
  players: playerList,
  playersBySlug,
  playerByName,
  opponents,
  venues,
  totals,
  titles,
  finals: finalsPlayed,
  records: raw.records,
  leaders: raw.leaders,
  seasonLeaders: raw.seasonLeaders,
  franchiseAliases: raw.franchiseAliases,
  matchesOfSeason,
  slugify,
};
