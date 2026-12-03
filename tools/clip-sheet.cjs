'use strict';
// A clip as one contact sheet, for the fresh reader who asks "what looks broken?" before a pass calls a clip met
// (.claude/iterate.md "Judges"; coach 210: pass 208 called its shifting arena met on a clip only its builder saw, and
// Aleix found it broken). One frame per second (or every <step> s), 4 across, 480 px each, beside the clip as
// <stem>-sheet.jpg; prints the sheet's path and the reader's question.
// Usage: node tools/clip-sheet.cjs <clip.mp4> [step seconds]
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const [clip, stepArg] = process.argv.slice(2);
if (!clip) { console.error('usage: node tools/clip-sheet.cjs <clip.mp4> [step seconds]'); process.exit(2); }
const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip]).toString());
const step = Number(stepArg) > 0 ? Number(stepArg) : Math.max(1, Math.ceil(seconds / 24));
const frames = Math.max(1, Math.floor(seconds / step)), rows = Math.ceil(frames / 4);
const out = path.join(path.dirname(clip), path.basename(clip, path.extname(clip)) + '-sheet.jpg');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', clip, '-vf', `fps=1/${step},scale=480:-1,tile=4x${rows}`,
  '-frames:v', '1', '-q:v', '4', out], { stdio: 'inherit' });
console.log(out);
console.log(`Reader (one fresh subagent, this sheet only): "A contact sheet, one frame every ${step} s, left to right then`
  + ' top to bottom, of a fight in a browser action game. What in it looks broken, buggy or wrong to a player? Up to 5,'
  + ' worst first, one line each naming the frames (row, column); \'nothing\' if nothing. Last line:'
  + ' VERDICT: PASS if nothing looks broken, else VERDICT: FAIL."');
