export const FACE_ORDER = ['W', 'G', 'R', 'B', 'O', 'Y'];

export const FACE_NAMES = {
  0: 'U (Up)',
  1: 'L (Left)',
  2: 'F (Front)',
  3: 'R (Right)',
  4: 'B (Back)',
  5: 'D (Down)',
};

export const COLOR_HEX = {
  W: '#f8fafc', // Crisp white
  G: '#16a34a', // Emerald green
  R: '#dc2626', // Crimson red
  B: '#2563eb', // Cobalt blue
  O: '#ea580c', // Vivid orange
  Y: '#eab308', // Rich yellow
};

export const COLOR_LABELS = {
  W: 'White',
  G: 'Green',
  R: 'Red',
  B: 'Blue',
  O: 'Orange',
  Y: 'Yellow',
};

export const SOLVED_STATE = FACE_ORDER.map((ch) => ch.repeat(9)).join('');

export const ALL_MOVES = [
  'U', "U'", 'U2',
  'D', "D'", 'D2',
  'L', "L'", 'L2',
  'R', "R'", 'R2',
  'F', "F'", 'F2',
  'B', "B'", 'B2',
];

export const FACE_AXIS_INFO = {
  U: { axis: 'y', layer: 1, cwAngle: -Math.PI / 2 },
  D: { axis: 'y', layer: -1, cwAngle: Math.PI / 2 },
  L: { axis: 'x', layer: -1, cwAngle: Math.PI / 2 },
  R: { axis: 'x', layer: 1, cwAngle: -Math.PI / 2 },
  F: { axis: 'z', layer: 1, cwAngle: -Math.PI / 2 },
  B: { axis: 'z', layer: -1, cwAngle: Math.PI / 2 },
};

export function getMoveAngle(move) {
  const face = move[0];
  const info = FACE_AXIS_INFO[face];
  if (!info) return { axis: 'y', layer: 1, angle: 0 };
  if (move.endsWith('2')) return { ...info, angle: info.cwAngle * 2 };
  if (move.endsWith("'")) return { ...info, angle: -info.cwAngle };
  return { ...info, angle: info.cwAngle };
}

export function invertMoveNotation(move) {
  if (!move) return '';
  if (move.endsWith('2')) return move;
  if (move.endsWith("'")) return move[0];
  return `${move[0]}'`;
}

function idx(face, row, col) {
  return face * 9 + row * 3 + col;
}

function rotateFaceCW(arr, face) {
  const temp = [
    [arr[idx(face, 0, 0)], arr[idx(face, 0, 1)], arr[idx(face, 0, 2)]],
    [arr[idx(face, 1, 0)], arr[idx(face, 1, 1)], arr[idx(face, 1, 2)]],
    [arr[idx(face, 2, 0)], arr[idx(face, 2, 1)], arr[idx(face, 2, 2)]],
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      arr[idx(face, j, i)] = temp[2 - i][j];
    }
  }
}

function applySingleCW(arr, face) {
  if (face === 'L') {
    rotateFaceCW(arr, 1);
    const temp = [arr[idx(0, 0, 0)], arr[idx(0, 1, 0)], arr[idx(0, 2, 0)]];
    for (let i = 2; i >= 0; i--) arr[idx(0, 2 - i, 0)] = arr[idx(4, i, 2)];
    for (let i = 0; i < 3; i++) arr[idx(4, i, 2)] = arr[idx(5, 2 - i, 0)];
    for (let i = 0; i < 3; i++) arr[idx(5, i, 0)] = arr[idx(2, i, 0)];
    for (let i = 0; i < 3; i++) arr[idx(2, i, 0)] = temp[i];
  } else if (face === 'U') {
    rotateFaceCW(arr, 0);
    const temp = [arr[idx(4, 0, 0)], arr[idx(4, 0, 1)], arr[idx(4, 0, 2)]];
    for (let i = 0; i < 3; i++) arr[idx(4, 0, i)] = arr[idx(1, 0, i)];
    for (let i = 0; i < 3; i++) arr[idx(1, 0, i)] = arr[idx(2, 0, i)];
    for (let i = 0; i < 3; i++) arr[idx(2, 0, i)] = arr[idx(3, 0, i)];
    for (let i = 0; i < 3; i++) arr[idx(3, 0, i)] = temp[i];
  } else if (face === 'F') {
    rotateFaceCW(arr, 2);
    const temp = [arr[idx(0, 2, 0)], arr[idx(0, 2, 1)], arr[idx(0, 2, 2)]];
    for (let i = 0; i < 3; i++) arr[idx(0, 2, i)] = arr[idx(1, 2 - i, 2)];
    for (let i = 0; i < 3; i++) arr[idx(1, i, 2)] = arr[idx(5, 0, i)];
    for (let i = 0; i < 3; i++) arr[idx(5, 0, i)] = arr[idx(3, 2 - i, 0)];
    for (let i = 0; i < 3; i++) arr[idx(3, i, 0)] = temp[i];
  } else if (face === 'R') {
    rotateFaceCW(arr, 3);
    const temp = [arr[idx(0, 0, 2)], arr[idx(0, 1, 2)], arr[idx(0, 2, 2)]];
    for (let i = 0; i < 3; i++) arr[idx(0, i, 2)] = arr[idx(2, i, 2)];
    for (let i = 0; i < 3; i++) arr[idx(2, i, 2)] = arr[idx(5, i, 2)];
    for (let i = 0; i < 3; i++) arr[idx(5, i, 2)] = arr[idx(4, 2 - i, 0)];
    for (let i = 0; i < 3; i++) arr[idx(4, 2 - i, 0)] = temp[i];
  } else if (face === 'B') {
    rotateFaceCW(arr, 4);
    const temp = [arr[idx(0, 0, 0)], arr[idx(0, 0, 1)], arr[idx(0, 0, 2)]];
    for (let i = 0; i < 3; i++) arr[idx(0, 0, i)] = arr[idx(3, i, 2)];
    for (let i = 0; i < 3; i++) arr[idx(3, i, 2)] = arr[idx(5, 2, 2 - i)];
    for (let i = 0; i < 3; i++) arr[idx(5, 2, i)] = arr[idx(1, i, 0)];
    for (let i = 0; i < 3; i++) arr[idx(1, 2 - i, 0)] = temp[i];
  } else if (face === 'D') {
    rotateFaceCW(arr, 5);
    const temp = [arr[idx(2, 2, 0)], arr[idx(2, 2, 1)], arr[idx(2, 2, 2)]];
    for (let i = 0; i < 3; i++) arr[idx(2, 2, i)] = arr[idx(1, 2, i)];
    for (let i = 0; i < 3; i++) arr[idx(1, 2, i)] = arr[idx(4, 2, i)];
    for (let i = 0; i < 3; i++) arr[idx(4, 2, i)] = arr[idx(3, 2, i)];
    for (let i = 0; i < 3; i++) arr[idx(3, 2, i)] = temp[i];
  }
}

export function applyMove(state, move) {
  if (!state || state.length !== 54 || !move) return state;
  const arr = state.split('');
  const face = move[0];
  const turns = move.endsWith('2') ? 2 : move.endsWith("'") ? 3 : 1;
  for (let t = 0; t < turns; t++) {
    applySingleCW(arr, face);
  }
  return arr.join('');
}

export function applyMoves(state, moves) {
  let curr = state;
  for (const m of moves) {
    curr = applyMove(curr, m);
  }
  return curr;
}

export function isSolvedState(state) {
  return state === SOLVED_STATE;
}

export function generateLocalScramble(length = 12) {
  const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
  const suffixes = ['', "'", '2'];
  const moves = [];
  let prevFace = -1;
  while (moves.length < length) {
    const f = Math.floor(Math.random() * 6);
    if (f === prevFace) continue;
    const s = suffixes[Math.floor(Math.random() * 3)];
    moves.push(`${faces[f]}${s}`);
    prevFace = f;
  }
  return {
    moves,
    state: applyMoves(SOLVED_STATE, moves),
  };
}

/**
 * Maps a cubie at grid position (x, y, z) in {-1, 0, 1}^3 to its visible stickers
 * from the canonical 54-char state string.
 * Face mapping:
 *  0 (W, +Y): row = z + 1, col = x + 1
 *  1 (G, -X): row = 1 - y, col = z + 1
 *  2 (R, +Z): row = 1 - y, col = x + 1
 *  3 (B, +X): row = 1 - y, col = 1 - z
 *  4 (O, -Z): row = 1 - y, col = 1 - x
 *  5 (Y, -Y): row = 1 - z, col = x + 1
 */
export function getCubieStickers(state, x, y, z) {
  const stickers = {};
  if (y === 1) stickers.py = state[idx(0, z + 1, x + 1)];
  if (y === -1) stickers.ny = state[idx(5, 1 - z, x + 1)];
  if (x === -1) stickers.nx = state[idx(1, 1 - y, z + 1)];
  if (x === 1) stickers.px = state[idx(3, 1 - y, 1 - z)];
  if (z === 1) stickers.pz = state[idx(2, 1 - y, x + 1)];
  if (z === -1) stickers.nz = state[idx(4, 1 - y, 1 - x)];
  return stickers;
}
