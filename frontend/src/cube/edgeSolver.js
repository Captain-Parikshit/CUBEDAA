import {applySizedMove,solvedState} from './sizedCubeModel.js';
import {inspectReduction} from './reduction.js';
export function solveEdges(state,size,{maxDepth=6,maxNodes=200000,timeoutMs=5000}={}){
 const initial=inspectReduction(state,size);
 if(!initial.centersSolved)return {solved:false,moves:[],limitReason:'Solve centers first'};
 const goal=solvedState(size),m=size-1,indices=[],centers=[],strips=[];
 for(let f=0;f<6;f++)for(let r=0;r<size;r++)for(let c=0;c<size;c++){
   const rb=r===0||r===m,cb=c===0||c===m;
   if(rb&&cb)continue;
   const j=indices.length;indices.push(f*size*size+r*size+c);
   if(!rb&&!cb)centers.push(j);
 }
 for(let f=0;f<6;f++)for(const side of [0,1,2,3]){
   const strip=[];
   for(let k=1;k<m;k++){
     const [r,c]=[[0,k],[m,k],[k,0],[k,m]][side];
     strip.push(indices.indexOf(f*size*size+r*size+c));
   }
   strips.push(strip);
 }
 const project=s=>indices.map(i=>s[i]).join('');
 const target=project(goal),root=project(state);
 const moves=[...'ULFRBD'].flatMap(f=>['','w'].flatMap(w=>['',"'",'2'].map(s=>f+w+s)));
 const labels=Array.from({length:goal.length},(_,i)=>String.fromCharCode(256+i)).join('');
 const lookup=new Map(indices.map((p,i)=>[p,i]));
 const perms=moves.map(move=>{const rotated=applySizedMove(labels,size,move);return indices.map(p=>lookup.get(rotated.charCodeAt(p)-256));});
 if(perms.some(p=>p.some(i=>i===undefined)))throw new Error('Edge projection not closed');
 const isGoal=s=>centers.every(i=>s[i]===target[i])&&strips.every(g=>g.every(i=>s[i]===s[g[0]]));
 const start=performance.now(),path=[],seen=new Set([root]);let nodes=0,reason=null;
 function dfs(s,remaining,last){
   if(++nodes>maxNodes||performance.now()-start>=timeoutMs){reason=nodes>maxNodes?'Node limit':'Timeout';return false;}
   if(isGoal(s))return true;
   if(!remaining)return false;
   for(let i=0;i<moves.length;i++){
     const key=moves[i].replace(/[2']/g,'');
     if(key===last)continue;
     const child=perms[i].map(j=>s[j]).join('');
     if(seen.has(child))continue;
     seen.add(child);path.push(moves[i]);
     if(dfs(child,remaining-1,key))return true;
     path.pop();seen.delete(child);
     if(reason)return false;
   }
   return false;
 }
 let found=false;
 for(let d=0;d<=maxDepth&&!reason;d++)if(dfs(root,d,'')){found=true;break;}
 const result=found?path.slice():[];
 const final=inspectReduction(result.reduce((s,m)=>applySizedMove(s,size,m),state),size);
 const validated=found&&final.centersSolved&&final.edgesPaired;
 return {algorithm:'Projected edge pairing IDDFS',solved:validated,validated,moves:validated?result:[],nodesVisited:nodes,executionTimeMs:performance.now()-start,limitReason:validated?null:reason||'Edge pairing depth limit'};
}
