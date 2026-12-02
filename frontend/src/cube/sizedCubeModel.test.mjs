import assert from 'node:assert/strict';
import { solvedState, applySizedMove, applySizedMoves, invertSizedMove } from './sizedCubeModel.js';
import { applyMove, ALL_MOVES, SOLVED_STATE } from './cubeModel.js';
for (const n of [2,3,4,5]) {
  const solved=solvedState(n);
  assert.equal(solved.length,6*n*n);
  const moves=[...ALL_MOVES];
  if(n>2) for(const f of 'ULFRBD') for(const s of ['', "'", '2']) moves.push(f+'w'+s);
  for(const move of moves) {
    const changed=applySizedMove(solved,n,move);
    assert.notEqual(changed,solved);
    assert.equal([...changed].sort().join(''),[...solved].sort().join(''));
    assert.equal(applySizedMove(changed,n,invertSizedMove(move)),solved);
    assert.equal(applySizedMoves(solved,n,[move,move,move,move]),solved);
  }
  const seq=Array.from({length:40},(_,i)=>moves[(i*17+Math.floor(i/3))%moves.length]);
  assert.equal(applySizedMoves(applySizedMoves(solved,n,seq),n,seq.slice().reverse().map(invertSizedMove)),solved);
}
let old=SOLVED_STATE, next=solvedState(3);
for(let i=0;i<180;i++){
  const move=ALL_MOVES[(i*7+Math.floor(i/5))%18];
  old=applyMove(old,move); next=applySizedMove(next,3,move);
  assert.equal(next,old,'3x3 compatibility: '+move);
}
assert.throws(()=>applySizedMove(solvedState(2),2,'Rw'));
assert.throws(()=>applySizedMove(solvedState(3),3,'invalid'));
console.log('Sized cube model tests passed');
