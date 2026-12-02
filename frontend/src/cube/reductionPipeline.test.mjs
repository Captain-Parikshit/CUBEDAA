import test from 'node:test';
import assert from 'node:assert/strict';
import {solveLargeCube} from './reductionPipeline.js';
import {solvedState,applySizedMoves} from './sizedCubeModel.js';
const noStage=()=>{throw new Error('Unexpected stage');};
for(const size of [4,5]){
 test(size+'x'+size+' solved input skips search',async()=>{
  const r=await solveLargeCube(solvedState(size),size,{runStage:noStage,solveNative:noStage});
  assert.equal(r.validated,true);assert.deepEqual(r.moves,[]);
 });
 test(size+'x'+size+' reduced scramble replays native solution',async()=>{
  const state=applySizedMoves(solvedState(size),size,['R','U2']);
  const r=await solveLargeCube(state,size,{runStage:noStage,solveNative:async projected=>{
   assert.equal(projected,applySizedMoves(solvedState(3),3,['R','U2']));
   return {solved:true,validated:true,moves:['U2',"R'"]};
  }});
  assert.equal(r.validated,true);assert.deepEqual(r.moves,['U2',"R'"]);
 });
 test(size+'x'+size+' rejects incorrect native solution',async()=>{
  const state=applySizedMoves(solvedState(size),size,['R']);
  const r=await solveLargeCube(state,size,{runStage:noStage,solveNative:async()=>({solved:true,moves:[]})});
  assert.equal(r.validated,false);assert.equal(r.failedStage,'native solver');
 });
 test(size+'x'+size+' rejects incorrect center stage',async()=>{
  const state=applySizedMoves(solvedState(size),size,['Rw']);
  const r=await solveLargeCube(state,size,{runStage:async()=>({solved:true,moves:[]}),solveNative:noStage});
  assert.equal(r.validated,false);assert.equal(r.failedStage,'centers');
 });
 test(size+'x'+size+' cancellation',async()=>{
  const controller=new AbortController();controller.abort();
  const r=await solveLargeCube(solvedState(size),size,{runStage:noStage,solveNative:noStage,signal:controller.signal});
  assert.equal(r.validated,false);assert.match(r.limitReason,/Cancelled/);
 });
}
