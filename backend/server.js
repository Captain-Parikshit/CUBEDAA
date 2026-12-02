const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const readline = require('readline');

const PORT = Number(process.env.PORT || 3001);
const CPP_ROOT = path.resolve(__dirname, '..', 'Rubikscube-Solver-In-C--main');
const ENGINE_EXE = path.join(CPP_ROOT, 'solver_engine.exe');
const DB_DIR = path.join(CPP_ROOT, 'PatternDatabase', 'Database');

class SolverBridge {
  constructor() {
    this.proc = null;
    this.rl = null;
    this.ready = false;
    this.readyPromise = null;
    this.pending = new Map();
    this.queue = Promise.resolve();
    this.reqSeq = 0;
    this.generation = 0;
    this.lastEngineError = null;
  }

  start() {
    if (this.proc && !this.proc.killed) return this.readyPromise;
    this.ready = false;
    this.lastEngineError = null;

    this.proc = spawn(ENGINE_EXE, [DB_DIR], {
      cwd: CPP_ROOT,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const proc = this.proc;
    this.rl = readline.createInterface({ input: proc.stdout });
    const rl = this.rl;
    this.rl.on('line', (line) => {
      if (this.proc !== proc) return;
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const msg = JSON.parse(trimmed);
        const handler = this.pending.get(msg.id);
        if (handler) {
          this.pending.delete(msg.id);
          clearTimeout(handler.timer);
          handler.resolve(msg);
        }
      } catch (err) {
        console.error('[engine stdout parse error]', trimmed, err.message);
      }
    });

    this.proc.stderr.on('data', (chunk) => {
      process.stderr.write(`[cpp-engine] ${chunk}`);
    });

    const fail = (err) => {
      rl.close();
      if (this.proc !== proc) return;
      this.proc = null;
      this.ready = false;
      this.readyPromise = null;
      this.lastEngineError = err.message;
      for (const [id, handler] of this.pending) {
        clearTimeout(handler.timer);
        handler.reject(err);
        this.pending.delete(id);
      }
      if (!proc.killed && proc.exitCode === null) proc.kill('SIGKILL');
    };
    proc.on('error', fail);
    proc.stdin.on('error', fail);
    proc.on('exit', (code, signal) => fail(new Error(`Engine exited (code=${code}, signal=${signal})`)));

    this.readyPromise = this.sendRaw('PING', [], 300000).then((res) => {
      if (this.proc !== proc) throw new Error('Engine replaced');
      this.ready = true;
      return res;
    }).catch(err => { fail(err); throw err; });
    return this.readyPromise;
  }

  sendRaw(cmd, args = [], timeoutMs = 30000) {
    if (!this.proc || this.proc.killed) {
      return Promise.reject(new Error('Solver engine process is not running'));
    }
    if (args.some(arg => /\s/.test(String(arg)))) return Promise.reject(new Error('Invalid whitespace in engine argument'));
    const proc = this.proc;
    const id = `req_${++this.reqSeq}`;
    const line = [id, cmd, ...args].join(' ') + '\n';
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Engine command ${cmd} timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      proc.stdin.write(line, err => {
        if (!err) return;
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      });
    });
  }

  enqueue(cmd, args = [], timeoutMs = 30000) {
    const generation = this.generation;
    const run = async () => {
      if (generation !== this.generation) throw new Error('Request cancelled');
      if (!this.proc || this.proc.killed) {
        await this.start();
      } else if (this.readyPromise) {
        await this.readyPromise;
      }
      if (generation !== this.generation) throw new Error('Request cancelled');
      return this.sendRaw(cmd, args, timeoutMs);
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => {});
    return next;
  }

  cancelAndRestart() {
    this.generation++;
    const old = this.proc;
    this.proc = null;
    this.ready = false;
    this.readyPromise = null;
    for (const [id, handler] of this.pending) {
      clearTimeout(handler.timer);
      handler.reject(new Error('Request cancelled'));
      this.pending.delete(id);
    }
    if (old && !old.killed) old.kill('SIGKILL');
    return this.start();
  }
}

const bridge = new SolverBridge();

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      const ping = await bridge.enqueue('PING', [], 15000);
      return sendJson(res, 200, { ok: true, engine: ping });
    }

    if (req.method === 'POST' && url.pathname === '/api/validate') {
      const body = await readJsonBody(req);
      const state = String(body.state || '');
      const result = await bridge.enqueue('VALIDATE', [state], 5000);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/apply') {
      const body = await readJsonBody(req);
      const state = String(body.state || '');
      const moves = Array.isArray(body.moves) ? body.moves.map(String) : [];
      const result = await bridge.enqueue('APPLY', [state, moves.length, ...moves], 5000);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/scramble') {
      const body = await readJsonBody(req);
      const length = Math.max(1, Math.min(50, Number(body.length || 12)));
      const result = await bridge.enqueue('SCRAMBLE', [length], 5000);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/solve') {
      const body = await readJsonBody(req);
      const state = String(body.state || '');
      const algorithm = String(body.algorithm || 'ASTAR').toUpperCase();
      const limits = body.limits || {};
      const maxDepth = Number(limits.maxDepth ?? 20);
      const maxNodes = Number(limits.maxNodes ?? 1000000);
      const maxMemoryMB = Number(limits.maxMemoryMB ?? 512);
      const timeoutMs = Number(limits.timeoutMs ?? 15000);
      const result = await bridge.enqueue(
        'SOLVE',
        [algorithm, state, maxDepth, maxNodes, maxMemoryMB, timeoutMs],
        Math.max(10000, timeoutMs + 5000)
      );
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/compare') {
      const body = await readJsonBody(req);
      const state = String(body.state || '');
      const algorithms = Array.isArray(body.algorithms) ? body.algorithms : ['ASTAR', 'IDASTAR', 'KOCIEMBA'];
      const limitsByAlgo = body.limitsByAlgo || {};
      const results = [];
      for (const algoRaw of algorithms) {
        const algo = String(algoRaw).toUpperCase();
        const limits = limitsByAlgo[algo] || body.limits || {};
        const maxDepth = Number(limits.maxDepth ?? (algo === 'BFS' ? 6 : algo === 'DFS' ? 7 : 20));
        const maxNodes = Number(limits.maxNodes ?? 1000000);
        const maxMemoryMB = Number(limits.maxMemoryMB ?? 512);
        const timeoutMs = Number(limits.timeoutMs ?? 15000);
        const resItem = await bridge.enqueue(
          'SOLVE',
          [algo, state, maxDepth, maxNodes, maxMemoryMB, timeoutMs],
          Math.max(10000, timeoutMs + 5000)
        );
        results.push(resItem);
      }
      return sendJson(res, 200, { ok: true, results });
    }

    if (req.method === 'POST' && url.pathname === '/api/cancel') {
      await bridge.cancelAndRestart();
      return sendJson(res, 200, { ok: true, status: 'restarted' });
    }

    return sendJson(res, 404, { ok: false, error: 'Endpoint not found' });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err.message });
  }
});

bridge.start().then(() => {
  console.log('C++ solver engine initialized.');
}).catch((err) => {
  console.error('Failed to initialize C++ solver engine:', err.message);
});

server.listen(PORT, () => {
  console.log(`CubeMind backend listening on http://localhost:${PORT}`);
});
