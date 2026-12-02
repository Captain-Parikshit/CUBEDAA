import {applySizedMove} from './sizedCubeModel.js';
import {inspectReduction} from './reduction.js';
export function solveEdges(state,size,{maxDepth=4,maxNodes=50000,timeoutMs=3000}={}){
 const initial=inspectReduction(state,size);
 if(!initial.centersSolved)return {solved:false,moves:[],limitReason:'Solve centers first'};
 const moves=[...'ULFRBD'].flatMap(f=>['','w'].flatMap(w=>['',"'",'2'].map(s=>f+w+s)));
 const start=performance.now(),path=[],seen=new Set([state]);let nodes=0,reason=null;
 function dfs(s,remaining,last){
   if(++nodes>maxNodes||performance.now()-start>=timeoutMs){reason=nodes>maxNodes?'Node limit':'Timeout';return false;}
   const status=inspectReduction(s,size);
   if(status.centersSolved&&status.edgesPaired)return true;
   if(!remaining)return false;
   for(const move of moves){
     const key=move.replace(/[2']/g,'');
     if(key===last)continue;
     const child=applySizedMove(s,size,move);
     if(seen.has(child))continue;
     seen.add(child);path.push(move);
     if(dfs(child,remaining-1,key))return true;
     path.pop();seen.delete(child);
     if(reason)return false;
   }
   return false;
 }
 let found=false;
 for(let d=0;d<=maxDepth&&!reason;d++)if(dfs(state,d,'')){found=true;break;}
 const result=found?path.slice():[];
 const final=inspectReduction(result.reduce((s,m)=>applySizedMove(s,size,m),state),size);
 const validated=found&&final.centersSolved&&final.edgesPaired;
 return {algorithm:'Bounded edge pairing IDDFS',solved:validated,validated,moves:validated?result:[],nodesVisited:nodes,executionTimeMs:performance.now()-start,limitReason:validated?null:reason||'Edge pairing depth limit'};
}
