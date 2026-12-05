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
//       A judge fails a question when it says FAIL or names a BLOCKING gap in it (each with its fix); a question passes
//       on 2 of 3. Logs the round and prints the verdict line for the commit, and FLIP when a verdict turned on the same gaps.
//   node tools/judge-round.cjs recheck <check> <image>...      then   tally <check> <report.txt> (one report)
//       After a round with blocking gaps, the same pass fixes them and ONE fresh judge re-checks only those gaps,
//       FIXED or STILL, twice at most; then the pass ships and the gaps still open go to BACKLOG.md. A new full round
//       (a new pass) only for a rebuild (Aleix: "the whole redo of the pass is what the judges are adding, they should
//       be more efficient while still maintaining a good output", PLAN "Judges", coach 249).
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
  if (s && s.hash === h) return `${check}: bar unchanged (${h}), round ${fullRounds(s) + 1} next.`;
  if (s && s.rounds.length && !why) throw new Error(`${check}: the bar changed after ${s.rounds.length} round(s) (${s.hash} -> ${h}). ` +
    'Judge against the frozen bar, or start over with --new-bar "<why>" and ship with its Call: line.');
  questions(bar);
  const old = s && s.rounds.length ? s.rounds.map(r => r.line).join('; ') : '';
  save(check, { check, bar, hash: h, rounds: [], previous: [...((s && s.previous) || []), ...(old ? [{ hash: s.hash, why, old }] : [])] });
  return old ? `${check}: new bar ${h}, back to round 1.\nCall: the ${check} bar was changed after ${old} (${why}). Override: should the old bar stand?`
    : `${check}: bar ${h} frozen, round 1 next.`;
}

// Every round's words carry it (Aleix: "maybe they are too strict for the wrong things which don't end up mattering
// anyways", PLAN "Judges"; Hollis's and Oswin's mantles failed on side views the game camera never shows).
const PLAYER = 'Fail only what a player would notice in play, at the game\'s camera. A gap seen only in a side strip, a close-up '
  + 'or the model lab is POLISH, never BLOCKING: those are the builder\'s tools. A weapon (the grip, its angle through the '
  + 'swing, the hit where the weapon is) is judged on the game-camera clip.\n\n';

function prompt(check, images) {
  const s = load(check);
  if (!s) throw new Error(`${check}: no bar yet; run start first`);
  const qs = questions(s.bar), last = s.rounds.filter(r => !r.recheck).pop();
  let out = 'You are a fresh judge. Judge only what you see in these images; open each with the Read tool and look at no other file.\n\n'
    + images.map(i => '- ' + i).join('\n') + '\n\nThe bar:\n' + s.bar.trim() + '\n\n' + PLAYER;
  if (last && last.blocking.length) out += 'An earlier round named these blocking gaps. For each, say FIXED or STILL, from these images alone:\n'
    + last.blocking.map(g => `- ${g}`).join('\n') + '\n\n';
  out += 'List every gap you see, one per line, as `BLOCKING: <QUESTION>: <gap> FIX: <how to fix it>` when it fails the bar\'s own words, or `POLISH: <QUESTION>: <gap>` when it does not. '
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

// Re-checks since the last full round, and the gaps still open from it (a rebuild's new round starts afresh).
const since = s => s.rounds.slice(s.rounds.findLastIndex(r => !r.recheck) + 1);
const fullRounds = s => s.rounds.filter(r => !r.recheck).length;
const open = s => {
  const full = s.rounds.filter(r => !r.recheck).pop();
  return full ? full.blocking.filter(g => !since(s).some(r => r.fixed.includes(g))) : [];
};
const RECHECKS = 2;

function recheck(check, images) {
  const s = load(check);
  if (!s) throw new Error(`${check}: no bar yet; run start first`);
  const gaps = open(s), done = since(s).length;
  if (!gaps.length) throw new Error(`${check}: no open blocking gaps to re-check`);
  if (done >= RECHECKS) throw new Error(`${check}: ${done} re-checks done; ship and put the open gaps in BACKLOG.md: ${gaps.join(' | ')}`);
  return 'You are a fresh judge. Judge only what you see in these images; open each with the Read tool and look at no other file.\n\n'
    + images.map(i => '- ' + i).join('\n') + '\n\n' + PLAYER
    + 'An earlier judge named these gaps. Look only at them; for each, one line `<the gap as written>: FIXED` or `<the gap as written>: STILL <what is left>`:\n'
    + gaps.map(g => `- ${g}`).join('\n');
}

// Pure (exported for the test): the gaps a re-check report marks FIXED. A gap it doesn't answer stays open.
function fixedIn(gaps, report) {
  const lines = report.split(/\r?\n/).map(l => l.toLowerCase());
  return gaps.filter(g => {
    const key = g.split(' FIX:')[0].trim().toLowerCase().slice(0, 40);
    // the verdict is the last `: FIXED` or `: STILL` on the line: a gap's own words may say "still" (pass 426: "the Hauler
    // still standing" never read as fixed)
    return lines.some(l => { const v = [...l.matchAll(/:\s*(fixed|still)\b/g)].pop();
      return l.includes(key) && (v ? v[1] === 'fixed' : /\bfixed\b/.test(l) && !/\bstill\b/.test(l)); });
  });
}

function tallyRecheck(check, s, report) {
  if (since(s).length >= RECHECKS) throw new Error(`${check}: ${RECHECKS} re-checks done; ship and put the open gaps in BACKLOG.md`);
  const gaps = open(s), fixed = fixedIn(gaps, report), still = gaps.filter(g => !fixed.includes(g));
  s.rounds.push({ recheck: true, line: `re-check ${fixed.length}/${gaps.length} fixed`, fixed, blocking: still });
  save(check, s);
  const n = since(s).length;
  const out = [`${check}, re-check ${n} of ${RECHECKS} on bar ${s.hash}: ${fixed.length}/${gaps.length} gaps fixed -> ${still.length ? 'OPEN' : 'MET'}`];
  for (const g of still) out.push('  still ' + g);
  if (still.length) out.push(n >= RECHECKS ? 'Re-checks spent: ship, and put the open gaps in BACKLOG.md.' : 'Fix them and re-check once more.');
  return out.join('\n');
}

function tally(check, reports) {
  const s = load(check);
  if (!s) throw new Error(`${check}: no bar yet; run start first`);
  if (reports.length === 1 && open(s).length) return tallyRecheck(check, s, reports[0]);
  if (reports.length !== 3) throw new Error(`${check}: ${reports.length} report(s); a round is three judges, a re-check one`);
  const v = judge(questions(s.bar), reports), last = s.rounds.filter(r => !r.recheck).pop();
  s.rounds.push({ line: v.line, pass: v.per.map(p => p.pass), blocking: v.blocking });
  save(check, s);
  const out = [`${check}, round ${fullRounds(s)} on bar ${s.hash}: ${v.line} -> ${v.per.every(p => p.pass) ? 'MET' : 'NOT MET'}`];
  if (last) v.per.forEach((p, i) => {
    if (last.pass[i] !== p.pass) out.push(`FLIP: ${p.name} went ${last.pass[i] ? 'PASS to FAIL' : 'FAIL to PASS'}; check its gaps changed, not just the votes.`);
  });
  if (!v.per.every(p => p.pass)) out.push(`Not met: fix the blocking gaps in this pass, then recheck (one fresh judge, only these gaps, ${RECHECKS} at most). No new full round unless it is rebuilt.`);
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
    else if (cmd === 'recheck') console.log(recheck(check, rest));
    else if (cmd === 'tally') {
      const text = rest.length ? rest.map(f => fs.readFileSync(f, 'utf8')) : fs.readFileSync(0, 'utf8').split(/^===\s*$/m);
      console.log(tally(check, text.map(t => t.trim()).filter(Boolean)));
    } else throw new Error('unknown command ' + cmd);
  } catch (e) { console.error('judge-round: ' + e.message); process.exitCode = 1; }
}
module.exports = { judge, questions, fixedIn };
