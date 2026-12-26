'use strict';

const path = require('path');
const express = require('express');

const D = require('./lib/data');
const V = require('./lib/views');
const { answerQuestion, modelConfig } = require('./lib/ask');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));

app.get('/', (req, res) => {
  res.send(V.home());
});

app.get('/matches', (req, res) => {
  res.send(V.matchesPage(req.query));
});

app.get('/match/:id', (req, res) => {
  const m = D.byId.get(String(req.params.id));
  if (!m) return res.status(404).send(notFound('That match is not in the archive.'));
  res.send(V.matchPage(m));
});

app.get('/seasons', (req, res) => {
  res.send(V.seasonsPage());
});

app.get('/season/:season', (req, res) => {
  const page = V.seasonPage(req.params.season);
  if (!page) return res.status(404).send(notFound('That season is not in the archive.'));
  res.send(page);
});

app.get('/players', (req, res) => {
  res.send(V.playersPage());
});

app.get('/player/:slug', (req, res) => {
  const p = D.playersBySlug.get(String(req.params.slug));
  const page = p ? V.playerPage(p) : null;
  if (!page) return res.status(404).send(notFound('That player is not in the archive.'));
  res.send(page);
});

app.get('/records', (req, res) => {
  res.send(V.recordsPage());
});

app.get('/about', (req, res) => {
  res.send(V.aboutPage());
});

app.get('/ask', async (req, res) => {
  const q = String(req.query.q || '').slice(0, 400);
  const wantsJson = req.query.format === 'json'
    || (req.get('accept') || '').includes('application/json')
    || req.get('x-requested-with') === 'fetch';
  if (!q.trim()) {
    if (wantsJson) return res.json({ question: '', answer: '', evidence: [], mode: 'none' });
    return res.send(V.askPage({ question: 'Ask a question', answer: 'Type a question about any RCB season, player, opponent or record from 2016 to 2026.', evidence: [], mode: 'none' }));
  }
  try {
    const out = await answerQuestion(q);
    if (wantsJson) return res.json(out);
    return res.send(V.askPage({ question: q, answer: out.answer, evidence: out.evidence, mode: out.mode }));
  } catch (err) {
    console.error('ask failed', err);
    if (wantsJson) return res.status(500).json({ error: 'Could not answer that one.' });
    return res.status(500).send(notFound('Something went wrong answering that question.'));
  }
});

app.get('/health', (req, res) => {
  res.json({ ok: true, matches: D.totals.matches, model: modelConfig() ? modelConfig().provider : 'none' });
});

app.use((req, res) => {
  res.status(404).send(notFound('That page is not here.'));
});

function notFound(message) {
  return V.layout({
    title: 'Not found',
    body: `<section class="sec page-head"><p class="eyebrow">404</p><h1 class="h1">${V.esc(message)}</h1>
      <p class="lede"><a href="/">Back to the archive</a></p></section>`,
  });
}

app.listen(PORT, () => {
  console.log(`RCB archive on http://localhost:${PORT} — ${D.totals.matches} matches, ${D.totals.seasons} seasons, model: ${modelConfig() ? modelConfig().provider : 'none'}`);
});
