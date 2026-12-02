import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { SOLVED_STATE, applyMoves, generateLocalScramble } from '../frontend/src/cube/cubeModel.js';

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

for (const len of [6, 12, 20, 25]) {
  const { moves, state } = generateLocalScramble(len);
  const res = await callEngine('SOLVE', ['KOCIEMBA', state, 25, 5000000, 512, 15000]);
  console.log(`\nKOCIEMBA (${len}-move scramble: ${moves.join(' ')}) ->`, {
    solved: res.solved,
    validated: res.validated,
    len: res.solutionLength,
    ms: res.executionTimeMs,
    visited: res.nodesVisited,
    expanded: res.nodesExpanded,
    memBytes: res.peakMemoryBytes,
    stats: res.stats,
    solution: res.moves.join(' '),
  });
  if (!res.solved || !res.validated) {
    console.error('KOCIEMBA FAILED!');
    proc.kill();
    process.exit(1);
  }
}

proc.kill();
