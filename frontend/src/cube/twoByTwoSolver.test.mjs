import assert from 'node:assert/strict';
import {solveTwoByTwo} from './twoByTwoSolver.js';
import {solvedState,applySizedMoves} from './sizedCubeModel.js';
const goal=solvedState(2);
for(const seq of [[],['R'],['U','F'],['R','U',"F'"],['L2','D','B','R']]){
 const state=applySizedMoves(goal,2,seq);
 const result=solveTwoByTwo(state,{maxDepth:seq.length,maxNodes:1000000,timeoutMs:10000});
 assert.equal(result.solved,true,seq.join(' '));
 assert.equal(applySizedMoves(state,2,result.moves),goal);
 assert.ok(result.solutionLength<=seq.length);
}
assert.equal(solveTwoByTwo(applySizedMoves(goal,2,['R']),{maxDepth:0}).solved,false);
assert.throws(()=>solveTwoByTwo('W'.repeat(24)));
console.log('2x2 solver tests passed');
