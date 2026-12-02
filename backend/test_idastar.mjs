import { spawn } from 'child_process';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import { SOLVED_STATE, applyMoves } from '../frontend/src/cube/cubeModel.js';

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

await callEngine('PING');

const tests = [
  { name: '6-move', moves: ['R', 'U', "F'", 'L2', 'D', "B'"] },
  { name: '8-move', moves: ['R', 'U', "F'", 'L2', 'D', "B'", 'R2', 'U'] },
  { name: '10-move', moves: ['R', 'U', "F'", 'L2', 'D', "B'", 'R2', 'U', 'F', "L'"] },
];

for (const tc of tests) {
  const st = applyMoves(SOLVED_STATE, tc.moves);
  console.log(`\n=== ${tc.name} scramble ===`);
  for (const algo of ['ASTAR', 'IDASTAR']) {
    const res = await callEngine('SOLVE', [algo, st, 20, 2000000, 512, 15000]);
    console.log(algo, {
      solved: res.solved,
      validated: res.validated,
      len: res.solutionLength,
      ms: res.executionTimeMs,
      visited: res.nodesVisited,
      expanded: res.nodesExpanded,
      memBytes: res.peakMemoryBytes,
      stats: res.stats,
      thresholdHistory: res.thresholdHistory,
    });
  }
}

proc.kill();
