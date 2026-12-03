// tools/judge-round.cjs: a question passes on 2 of 3 judges, and a judge that names a BLOCKING gap fails it.
'use strict';
const assert = require('node:assert');
const { judge, questions } = require('../tools/judge-round.cjs');

const qs = questions('Bosses big, a clear silhouette.\nLOOK: does the model read as the card?\nWEAPON: is the bill held?');
assert.deepStrictEqual(qs.map(q => q.name), ['LOOK', 'WEAPON']);
assert.throws(() => questions('no questions here'), /names no question/);

const pass = 'POLISH: LOOK: hat a bit brown\nLOOK: PASS\nWEAPON: PASS';
// Pass 242 round 1: "LOOK: PASS" while naming the hook as the worst gap. Named as blocking, it is a fail.
const hook = 'BLOCKING: LOOK: the hook is a stub at his hip, the card raises it\nLOOK: PASS\n**WEAPON: PASS**';
const fail = 'BLOCKING: WEAPON: the bill goes through the deck\nLOOK: PASS\nWEAPON: FAIL';
let v = judge(qs, [pass, hook, fail]);
assert.strictEqual(v.line, 'LOOK 2/3, WEAPON 2/3');
assert.deepStrictEqual(v.per.map(p => p.pass), [true, true]);
assert.deepStrictEqual(v.blocking, ['LOOK: the hook is a stub at his hip, the card raises it', 'WEAPON: the bill goes through the deck']);
v = judge(qs, [hook, hook, pass]);
assert.deepStrictEqual(v.per.map(p => p.pass), [false, true], 'two judges naming a blocking gap fail the question');
v = judge(qs, ['LOOK: PASS', pass, pass]);
assert.strictEqual(v.line, 'LOOK 3/3, WEAPON 2/3', 'a judge silent on a question does not pass it');
// Round 2 judges echo old gaps first: an echoed gap reading "passes..." is not a vote; the last verdict line is.
const echo = '- WEAPON: passes through the deck: STILL\nBLOCKING: WEAPON: passes through the deck\nLOOK: PASS\nWEAPON: FAIL';
v = judge(qs, [echo, echo, pass]);
assert.deepStrictEqual(v.per.map(p => p.pass), [true, false], 'an echoed gap is not a verdict');
// An empty BLOCKING: heading does not swallow the next line; bold and dashes are read.
const styled = 'BLOCKING:\n**LOOK \u2014 PASS**\n- **WEAPON:** PASS';
v = judge(qs, [styled, styled, '**BLOCKING: LOOK:** hook small**\nLOOK: FAIL\nWEAPON: PASS']);
assert.strictEqual(v.line, 'LOOK 2/3, WEAPON 3/3');
assert.deepStrictEqual(v.blocking, ['LOOK: hook small']);
console.log('judge-round: ok');
