import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { ALL_MOVES, SOLVED_STATE, applyMove, applyMoves } from '../frontend/src/cube/cubeModel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CPP_ROOT = path.resolve(__dirname, '..', 'Rubikscube-Solver-In-C--main');
const ENGINE_EXE = path.join(CPP_ROOT, 'solver_engine.exe');
const DB_DIR = path.join(CPP_ROOT, 'PatternDatabase', 'Database');

const proc = spawn(ENGINE_EXE, [DB_DIR], { cwd: CPP_ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
const rl = readline.createInterface({ input: proc.stdout });
const pending = new Map();
let seq = 0;

rl.on('line', (line) => {
  const msg = JSON.parse(line);
  const res = pending.get(msg.id);
  if (res) {
    pending.delete(msg.id);
    res(msg);
  }
});

function callEngine(cmd, args = []) {
  const id = `t_${++seq}`;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    proc.stdin.write(`${id} ${cmd} ${args.join(' ')}\n`);
  });
}

const ping = await callEngine('PING');
console.log('PING:', ping);

let mismatches = 0;
for (const m of ALL_MOVES) {
  const jsState = applyMove(SOLVED_STATE, m);
  const cppRes = await callEngine('APPLY', [SOLVED_STATE, 1, m]);
  if (!cppRes.ok || cppRes.state !== jsState) {
    console.error(`MISMATCH on single move ${m}:\n  JS : ${jsState}\n  CPP: ${cppRes.state}`);
    mismatches++;
  }
}

for (let t = 0; t < 10; t++) {
  const seqMoves = [];
  for (let i = 0; i < 20; i++) {
    seqMoves.push(ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)]);
  }
  const jsState = applyMoves(SOLVED_STATE, seqMoves);
  const cppRes = await callEngine('APPLY', [SOLVED_STATE, seqMoves.length, ...seqMoves]);
  if (!cppRes.ok || cppRes.state !== jsState) {
    console.error(`MISMATCH on 20-move sequence #${t}:\n  JS : ${jsState}\n  CPP: ${cppRes.state}`);
    mismatches++;
  }
}

console.log(`JS <-> C++ BitBoardModel sync test completed. Mismatches: ${mismatches}`);
proc.kill();
process.exit(mismatches === 0 ? 0 : 1);
