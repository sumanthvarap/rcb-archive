'use strict';

/* Checks the question box against the archive. No API key needed: this runs the
   plain computed path, which is what the site answers with when no key is set.

   node test/ask-test.js */

const { compute } = require('../lib/ask');

const CASES = [
  { q: 'How did RCB do in 2016?', want: ['16 matches', '9 won', '7 lost', 'Final'] },
  { q: 'RCB record in 2019', want: ['5 won', '8 lost', 'no result'] },
  { q: 'How many matches did RCB win in 2025?', want: ['11 won'] },
  { q: 'How many matches did RCB play in 2020?', want: ['15 matches'] },
  { q: 'RCB vs Chennai Super Kings head to head', want: ['Chennai Super Kings', 'matches'] },
  { q: 'RCB record against Mumbai Indians', want: ['Mumbai Indians'] },
  { q: 'How did RCB do against Sunrisers Hyderabad', want: ['Sunrisers Hyderabad'] },
  { q: 'Kohli runs in 2016', want: ['973'] },
  { q: 'How many runs did Virat Kohli score in 2023?', want: ['runs'] },
  { q: 'AB de Villiers career numbers', want: ['2598'] },
  { q: 'How many wickets did Yuzvendra Chahal take for RCB?', want: ['104'] },
  { q: 'Kohli against Chennai Super Kings', want: ['V Kohli', 'Chennai Super Kings'] },
  { q: 'Most runs for RCB', want: ['V Kohli', '6204'] },
  { q: 'Most sixes for RCB', want: ['sixes'] },
  { q: 'Most wickets for RCB', want: ['Chahal'] },
  { q: 'Best bowling figures', want: ['5/18'] },
  { q: 'Highest individual score for RCB', want: ['129'] },
  { q: 'Most sixes in an innings', want: ['12 sixes'] },
  { q: 'Highest team total', want: ['262'] },
  { q: "RCB's biggest win", want: ['runs'] },
  { q: 'How many matches has RCB played in total?', want: ['163 matches', '84 won', '78 lost'] },
  { q: 'RCB win loss record 2016 to 2026', want: ['163 matches'] },
  { q: 'Who won the 2026 final?', want: ['RCB won by 5 wickets'] },
  { q: 'Did RCB win the 2025 final?', want: ['RCB won by 6 runs'] },
  { q: 'RCB in the 2016 final', want: ['SRH won by 8 runs'] },
  { q: 'How many titles have RCB won?', want: ['2025', '2026'] },
  { q: 'Record at Chinnaswamy', want: ['M Chinnaswamy Stadium'] },
  { q: 'RCB record at Wankhede', want: ['Wankhede'] },
  { q: 'Best economy rate', want: ['economy'] },
  { q: 'Most player of the match awards', want: ['V Kohli'] },
  { q: 'How many sixes have RCB hit in total?', want: ['sixes'] },
  { q: "RCB's best season", want: ['season'] },
  { q: 'Most runs in 2022', want: ['2022'] },
  { q: 'Most wickets in 2021', want: ['2021'] },
  { q: 'How many centuries have RCB players scored?', want: ['hundreds'] },
  { q: 'What was RCB\u2019s record in the 2016 knockouts?', want: ['Qualifier 1'] },
];

let pass = 0;
let fail = 0;
const seen = new Set();

for (const c of CASES) {
  const a = compute(c.q);
  const text = [a.headline, ...a.lines].join(' ');
  const missing = c.want.filter((w) => !text.toLowerCase().includes(w.toLowerCase()));
  const ok = missing.length === 0;
  if (ok) pass += 1; else fail += 1;
  seen.add(a.intent);
  console.log(`\n${ok ? 'PASS' : 'FAIL'}  ${c.q}`);
  console.log(`  intent: ${a.intent}${ok ? '' : '  missing: ' + JSON.stringify(missing)}`);
  console.log(`  ${text}`);
}

console.log(`\n${pass} passed, ${fail} failed, intents used: ${[...seen].sort().join(', ')}`);
process.exitCode = fail ? 1 : 0;
