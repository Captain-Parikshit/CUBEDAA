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

const s4 = applyMoves(SOLVED_STATE, ['R', 'U', "F'", 'L2']);
const s8 = applyMoves(SOLVED_STATE, ['R', 'U', "F'", 'L2', 'D', "B'", 'R2', 'U']);

console.log('--- 4-move scramble ---');
for (const algo of ['ASTAR', 'BFS', 'DFS']) {
  const res = await callEngine('SOLVE', [algo, s4, 6, 500000, 256, 5000]);
  console.log(algo, {
    solved: res.solved,
    validated: res.validated,
    len: res.solutionLength,
    ms: res.executionTimeMs,
    visited: res.nodesVisited,
    expanded: res.nodesExpanded,
    memBytes: res.peakMemoryBytes,
    limitReached: res.limitReached,
    limitReason: res.limitReason,
    moves: res.moves,
  });
}

console.log('--- 8-move scramble (BFS/DFS should cleanly hit limits, ASTAR should solve) ---');
for (const algo of ['ASTAR', 'BFS', 'DFS']) {
  const maxD = algo === 'ASTAR' ? 20 : 5;
  const maxN = algo === 'ASTAR' ? 1000000 : 100000;
  const res = await callEngine('SOLVE', [algo, s8, maxD, maxN, 256, 5000]);
  console.log(algo, {
    solved: res.solved,
    validated: res.validated,
    len: res.solutionLength,
    ms: res.executionTimeMs,
    visited: res.nodesVisited,
    expanded: res.nodesExpanded,
    memBytes: res.peakMemoryBytes,
    limitReached: res.limitReached,
    limitReason: res.limitReason,
  });
}

proc.kill();
