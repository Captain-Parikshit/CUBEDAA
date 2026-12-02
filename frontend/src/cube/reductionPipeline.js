import {inspectReduction,projectReducedCube,validateLargeSolution} from './reduction.js';
import {inspectParity,tryParityCorrection} from './parity.js';
import {applySizedMoves,solvedState} from './sizedCubeModel.js';
export async function solveLargeCube(state,size,{runStage,solveNative,onStage=()=>{},signal}){
 const start=performance.now(),moves=[],stages=[];
 let current=state,stage='inspection';
 const check=()=>{if(signal?.aborted)throw new Error('Cancelled');};
 const apply=(result,validate)=>{
   check();
   if(!result.solved||!Array.isArray(result.moves))throw new Error(result.limitReason||'Stage failed');
   const next=applySizedMoves(current,size,result.moves);
   if(!validate(next))throw new Error('Stage validation failed');
   current=next;moves.push(...result.moves);
   stages.push({stage,moves:result.moves.length,nodesVisited:result.nodesVisited??null});
 };
 try{
   check();inspectReduction(current,size);
   if(current!==solvedState(size)){
     stage='centers';onStage(stage);
     if(!inspectReduction(current,size).centersSolved)apply(await runStage(stage,current,size),s=>inspectReduction(s,size).centersSolved);
     stage='edges';onStage(stage);
     if(!inspectReduction(current,size).edgesPaired)apply(await runStage(stage,current,size),s=>{const r=inspectReduction(s,size);return r.centersSolved&&r.edgesPaired;});
     stage='parity';onStage(stage);check();
     if(!inspectParity(current,size).valid3x3)apply(tryParityCorrection(current,size),s=>inspectParity(s,size).valid3x3);
     stage='native solver';onStage(stage);check();
     if(current!==solvedState(size))apply(await solveNative(projectReducedCube(current,size)),s=>s===solvedState(size));
   }
   stage='final validation';check();
   if(!validateLargeSolution(state,size,moves))throw new Error('Full-size replay failed');
   return {solved:true,validated:true,moves,stages,executionTimeMs:performance.now()-start};
 }catch(e){return {solved:false,validated:false,moves:[],stages,failedStage:stage,limitReason:stage+': '+e.message,executionTimeMs:performance.now()-start};}
}
