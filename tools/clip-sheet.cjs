'use strict';
// A clip as one contact sheet, for the fresh reader who asks "what looks broken?" before a pass calls a clip met
// (.claude/iterate.md "Judges"; coach 210: pass 208 called its shifting arena met on a clip only its builder saw, and
// Aleix found it broken). One frame per second (or every <step> s), 4 across, 480 px each, beside the clip as
// <stem>-sheet.jpg; prints the sheet's path and the reader's question.
// --look <image>: the picked look (the board Aleix chose) stacked above the sheet, and the player's question instead:
// what would a player complain about, against that look. Coach 265 on v7.275.0's Corvel run (the build Aleix played):
// the "broken" question named 1 of his 10 notes (camera clips); with the look, two readers each named 3 (washed out,
// foes no threat, glitches) and the hero oversized next to the foes. A reader without a reference can't call "too
// bright" or "too big".
// Usage: node tools/clip-sheet.cjs <clip.mp4> [step seconds] [--look <image>]
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const args = process.argv.slice(2);
const lookAt = args.indexOf('--look');
const look = lookAt >= 0 ? args.splice(lookAt, 2)[1] : null;
const [clip, stepArg] = args;
if (!clip || (lookAt >= 0 && !look)) { console.error('usage: node tools/clip-sheet.cjs <clip.mp4> [step seconds] [--look <image>]'); process.exit(2); }
const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip]).toString());
const step = Number(stepArg) > 0 ? Number(stepArg) : Math.max(1, Math.ceil(seconds / 24));
const frames = Math.max(1, Math.floor(seconds / step)), rows = Math.ceil(frames / 4);
const out = path.join(path.dirname(clip), path.basename(clip, path.extname(clip)) + '-sheet.jpg');
const tile = `fps=1/${step},scale=480:-1,tile=4x${rows}`;
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', clip, ...(look ? ['-i', look] : []),
  ...(look ? ['-filter_complex', `[0]${tile}[s];[1]scale=1920:-1[l];[l][s]vstack`] : ['-vf', tile]),
  '-frames:v', '1', '-q:v', '4', out], { stdio: 'inherit' });
console.log(out);
const tail = ' Up to 5, worst first, one line each naming the frames (row, column';
console.log(look
  ? `Reader (one fresh subagent, this sheet only): "The top part is the look the owner picked for this game. Below it is a`
    + ` contact sheet of a real run of today's build, one frame every ${step} s, left to right then top to bottom. You are`
    + ' a player in your first minutes of this build. What would you complain about? Judge the whole thing as a player'
    + ' sees it: the hero\'s size against doors, people and foes; the light and colour against the picked look; anything'
    + ' broken or glitched; whether the foes look like a threat; anything that looks unfinished.' + tail
    + ' of the lower sheet); \'nothing\' if nothing. Last line: VERDICT: PASS if a player would accept it as finished,'
    + ' else VERDICT: FAIL."'
  : `Reader (one fresh subagent, this sheet only): "A contact sheet, one frame every ${step} s, left to right then`
    + ' top to bottom, of a fight in a browser action game. What in it looks broken, buggy or wrong to a player?' + tail
    + '); \'nothing\' if nothing. Last line: VERDICT: PASS if nothing looks broken, else VERDICT: FAIL."');
