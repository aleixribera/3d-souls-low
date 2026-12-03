'use strict';
// A check three judges decide (.claude/iterate.md "Judges"), round by round, on one frozen bar.
//   node tools/judge-round.cjs start <check> <bar.txt> [--new-bar "<why>"]
//       Freezes the bar before round 1. Its lines `NAME: question` are the questions (LOOK, WEAPON...); the rest is
//       the owner's bar, given verbatim. The same bar again is a no-op; a different one is refused unless --new-bar,
//       which starts the check over at round 1 and prints the `Call:` line its commit carries.
//   node tools/judge-round.cjs prompt <check> <image>...
//       Prints the judges' words: the bar, the images and the answer format; from round 2 the last round's blocking
//       gaps, each to mark FIXED or STILL. Give all three judges this exact text, in one message.
//   node tools/judge-round.cjs tally <check> [report.txt...]   (or the three reports on stdin, split by a line ===)
//       A judge fails a question when it says FAIL or names a BLOCKING gap in it; a question passes on 2 of 3.
//       Logs the round and prints the verdict line for the commit, and FLIP when a verdict turned on the same gaps.
// Why: pass 242's six look judges named the same worst gap (the hook a stub at his hip) in both rounds, yet voted 3/3
// PASS then 0/3 FAIL; pass 243 met its weapon question only after rewriting the bar before round 3 (coach 245).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '..', '.scratch', 'judging');
const file = check => path.join(dir, check.replace(/[^\w-]/g, '_') + '.json');
const load = check => { try { return JSON.parse(fs.readFileSync(file(check), 'utf8')); } catch { return null; } };
const save = (check, s) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file(check), JSON.stringify(s, null, 1)); };
const hash = text => crypto.createHash('sha1').update(text.replace(/\r/g, '').trim()).digest('hex').slice(0, 10);

function questions(bar) {
  const qs = [...bar.matchAll(/^([A-Z][A-Z-]{1,20}):\s*(.+)$/gm)].map(m => ({ name: m[1], text: m[2] }));
  if (!qs.length) throw new Error('the bar names no question: add lines like `LOOK: does the model read as the card?`');
  return qs;
}

function start(check, bar, why) {
  const s = load(check), h = hash(bar);
  if (s && s.hash === h) return `${check}: bar unchanged (${h}), round ${s.rounds.length + 1} next.`;
  if (s && s.rounds.length && !why) throw new Error(`${check}: the bar changed after ${s.rounds.length} round(s) (${s.hash} -> ${h}). ` +
    'Judge against the frozen bar, or start over with --new-bar "<why>" and ship with its Call: line.');
  questions(bar);
  const old = s && s.rounds.length ? s.rounds.map(r => r.line).join('; ') : '';
  save(check, { check, bar, hash: h, rounds: [], previous: [...((s && s.previous) || []), ...(old ? [{ hash: s.hash, why, old }] : [])] });
  return old ? `${check}: new bar ${h}, back to round 1.\nCall: the ${check} bar was changed after ${old} (${why}). Override: should the old bar stand?`
    : `${check}: bar ${h} frozen, round 1 next.`;
}

function prompt(check, images) {
  const s = load(check);
  if (!s) throw new Error(`${check}: no bar yet; run start first`);
  const qs = questions(s.bar), last = s.rounds[s.rounds.length - 1];
  let out = 'You are a fresh, strict judge. Judge only what you see in these images; open each with the Read tool and look at no other file.\n\n'
    + images.map(i => '- ' + i).join('\n') + '\n\nThe bar:\n' + s.bar.trim() + '\n\n';
  if (last && last.blocking.length) out += 'An earlier round named these blocking gaps. For each, say FIXED or STILL, from these images alone:\n'
    + last.blocking.map(g => `- ${g}`).join('\n') + '\n\n';
  out += 'List every gap you see, one per line, as `BLOCKING: <QUESTION>: <gap>` when it fails the bar\'s own words, or `POLISH: <QUESTION>: <gap>` when it does not. '
    + 'Then end with one line per question: ' + qs.map(q => '`' + q.name + ': PASS|FAIL`').join(', ')
    + '. A question with a BLOCKING gap is a FAIL.';
  return out;
}

// Pure: reports in, verdicts out (exported for the test).
const S = '[^\\w\\n]*';
function judge(qs, reports) {
  const per = qs.map(q => {
    const votes = reports.map(r => {
      // The last verdict line counts (an echoed gap or the format line may come first); one line at a time.
      const said = [...r.matchAll(new RegExp('^' + S + q.name + S + '[:\u2013\u2014-]' + S + '(PASS|FAIL)\\b', 'gmi'))].pop();
      const blocking = [...r.matchAll(new RegExp('^' + S + 'BLOCKING' + S + ':' + S + q.name + S + ':[ \\t*_]*(.+)$', 'gmi'))]
        .map(m => m[1].replace(/[\s*_]+$/, '')).filter(Boolean);
      return { pass: !!said && said[1].toUpperCase() === 'PASS' && !blocking.length, blocking };
    });
    const n = votes.filter(v => v.pass).length;
    return { name: q.name, n, of: reports.length, pass: n * 3 >= reports.length * 2, blocking: votes.flatMap(v => v.blocking.map(b => `${q.name}: ${b}`)) };
  });
  return { per, line: per.map(p => `${p.name} ${p.n}/${p.of}`).join(', '), blocking: [...new Set(per.flatMap(p => p.blocking))] };
}

function tally(check, reports) {
  const s = load(check);
  if (!s) throw new Error(`${check}: no bar yet; run start first`);
  if (reports.length !== 3) throw new Error(`${check}: ${reports.length} report(s); a round is three judges`);
  const v = judge(questions(s.bar), reports), last = s.rounds[s.rounds.length - 1];
  s.rounds.push({ line: v.line, pass: v.per.map(p => p.pass), blocking: v.blocking });
  save(check, s);
  const out = [`${check}, round ${s.rounds.length} on bar ${s.hash}: ${v.line} -> ${v.per.every(p => p.pass) ? 'MET' : 'NOT MET'}`];
  if (last) v.per.forEach((p, i) => {
    if (last.pass[i] !== p.pass) out.push(`FLIP: ${p.name} went ${last.pass[i] ? 'PASS to FAIL' : 'FAIL to PASS'}; check its gaps changed, not just the votes.`);
  });
  if (s.rounds.length >= 3 && !v.per.every(p => p.pass)) out.push(`Round ${s.rounds.length} not met: cut or carry it (BACKLOG), don't re-roll the panel.`);
  for (const g of v.blocking) out.push('  blocking ' + g);
  return out.join('\n');
}

if (require.main === module) {
  const [cmd, check, ...rest] = process.argv.slice(2);
  try {
    if (!check) throw new Error('usage: node tools/judge-round.cjs start|prompt|tally <check> ...');
    if (cmd === 'start') {
      const i = rest.indexOf('--new-bar'), why = i >= 0 ? rest[i + 1] : null;
      if (i >= 0 && !why) throw new Error('--new-bar needs its reason');
      const bar = rest.filter((a, j) => i < 0 || (j !== i && j !== i + 1))[0];
      console.log(start(check, fs.readFileSync(bar, 'utf8'), why));
    } else if (cmd === 'prompt') console.log(prompt(check, rest));
    else if (cmd === 'tally') {
      const text = rest.length ? rest.map(f => fs.readFileSync(f, 'utf8')) : fs.readFileSync(0, 'utf8').split(/^===\s*$/m);
      console.log(tally(check, text.map(t => t.trim()).filter(Boolean)));
    } else throw new Error('unknown command ' + cmd);
  } catch (e) { console.error('judge-round: ' + e.message); process.exitCode = 1; }
}
module.exports = { judge, questions };
