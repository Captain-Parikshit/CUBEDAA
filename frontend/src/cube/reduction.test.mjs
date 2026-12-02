import assert from 'node:assert/strict';
import {solvedState,applySizedMoves} from './sizedCubeModel.js';
import {inspectReduction,projectReducedCube,validateLargeSolution} from './reduction.js';
for(const size of [4,5]){
 const goal=solvedState(size);
 const status=inspectReduction(goal,size);
 assert.equal(status.centersSolved,true);
 assert.equal(status.edgesPaired,true);
 assert.equal(status.edges.length,12);
 const seq=['R','U2',"F'",'D'];
 const state=applySizedMoves(goal,size,seq);
 assert.equal(projectReducedCube(state,size),applySizedMoves(solvedState(3),3,seq));
 assert.equal(validateLargeSolution(state,size,["D'",'F','U2',"R'"]),true);
 const wide=applySizedMoves(goal,size,['Rw']);
 assert.equal(inspectReduction(wide,size).centersSolved,false);
 assert.throws(()=>projectReducedCube(wide,size));
}
console.log('Reduction tests passed');
