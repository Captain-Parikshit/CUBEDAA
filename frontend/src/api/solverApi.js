export async function checkHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json();
}

export async function validateCubeState(state) {
  const res = await fetch('/api/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state }),
  });
  return res.json();
}

export async function requestScramble(length = 12) {
  const res = await fetch('/api/scramble', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ length }),
  });
  return res.json();
}

export async function solveCube({ state, algorithm, limits, signal }) {
  const res = await fetch('/api/solve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, algorithm, limits }),
    signal,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Solve failed (${res.status})`);
  }
  return res.json();
}

export async function compareAlgorithms({ state, algorithms, limitsByAlgo, signal }) {
  const res = await fetch('/api/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, algorithms, limitsByAlgo }),
    signal,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Comparison failed (${res.status})`);
  }
  return res.json();
}

export async function cancelSolver() {
  const res = await fetch('/api/cancel', { method: 'POST' });
  return res.json();
}
