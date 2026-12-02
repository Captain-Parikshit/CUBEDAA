import {applySizedMove,solvedState} from './sizedCubeModel.js';
import {inspectReduction} from './reduction.js';
export function solveCenters(state,size,{maxDepth=7,maxNodes=300000,timeoutMs=5000}={}){
  inspectReduction(state,size);
  const goal=solvedState(size), indices=[];
  for(let f=0;f<6;f++)for(let r=1;r<size-1;r++)for(let c=1;c<size-1;c++)indices.push(f*size*size+r*size+c);
  // Centers form a closed projection under outer and wide turns.
  const project=s=>indices.map(i=>s[i]).join('');
  const target=project(goal), initial=project(state);
  const moves=[...'ULFRBD'].flatMap(f=>['', 'w'].flatMap(w=>['',"'",'2'].map(s=>f+w+s)));
  // Derive center permutations using distinct markers on every facelet.
  const labels=Array.from({length:goal.length},(_,i)=>String.fromCharCode(256+i)).join('');
  const lookup=new Map(indices.map((p,i)=>[p,i]));
  const perms=moves.map(m=>{const rotated=applySizedMove(labels,size,m);return indices.map(p=>lookup.get(rotated.charCodeAt(p)-256));});
  if(perms.some(p=>p.some(i=>i===undefined)))throw new Error('Center projection is not closed');
  const maxChanged=Math.max(...perms.map(p=>p.filter((v,i)=>v!==i).length));
  const h=s=>{let wrong=0;for(let i=0;i<s.length;i++)if(s[i]!==target[i])wrong++;return Math.ceil(wrong/maxChanged);};
  const start=performance.now(), path=[], seen=new Set([initial]);let nodes=0,reason=null;
  function dfs(s,g,b,last){
    if(++nodes>maxNodes||performance.now()-start>=timeoutMs){reason=nodes>maxNodes?'Node limit':'Timeout';return false;}
    if(g+h(s)>b)return false;
    if(s===target)return true;
    if(g===b)return false;
    for(let i=0;i<moves.length;i++){
      const key=moves[i].replace(/[2']/g,'');
      if(key===last)continue;
      const next=perms[i].map(j=>s[j]).join('');
      if(seen.has(next))continue;
      seen.add(next);path.push(moves[i]);
      if(dfs(next,g+1,b,key))return true;
      path.pop();seen.delete(next);if(reason)return false;
    }
    return false;
  }
  let found=false;
  for(let b=h(initial);b<=maxDepth&&!reason;b++)if(dfs(initial,0,b,'')){found=true;break;}
  const result=found?path.slice():[];
  const final=result.reduce((s,m)=>applySizedMove(s,size,m),state);
  const validated=found&&inspectReduction(final,size).centersSolved;
  return {solved:validated,validated,moves:validated?result:[],nodesVisited:nodes,executionTimeMs:performance.now()-start,limitReason:validated?null:reason||'Center search depth limit'};
}
