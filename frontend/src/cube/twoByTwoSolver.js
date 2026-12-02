import {cornerPattern,projectCorners} from './cornerPattern.js';
import {solvedState,applySizedMove} from './sizedCubeModel.js';
const MOVES=[...'ULFRBD'].flatMap(f=>['',"'",'2'].map(s=>f+s));
const GOAL=solvedState(2);
// Exact reverse BFS distances for all states within three face turns.
// A state absent from this complete table needs at least four turns.
let nearGoal;
function buildNearGoal(){
  if(nearGoal)return nearGoal;
  const distances=new Map([[GOAL,0]]),queue=[GOAL];
  for(let i=0;i<queue.length;i++){
    const s=queue[i],d=distances.get(s);
    if(d===3)continue;
    for(const m of MOVES){
      const child=applySizedMove(s,2,m);
      if(!distances.has(child)){distances.set(child,d+1);queue.push(child);}
    }
  }
  nearGoal=distances;return distances;
}
function heuristic(s,table,pattern){
  let wrong=0;for(let i=0;i<24;i++)if(s[i]!==GOAL[i])wrong++;
  return Math.max(Math.ceil(wrong/12),table.get(s)??4,pattern.get(projectCorners(s))??0);
}
export function solveTwoByTwo(state,{maxDepth=14,maxNodes=500000,timeoutMs=3000}={}){
  if(typeof state!=='string'||state.length!==24||[...state].sort().join('')!==[...GOAL].sort().join(''))throw new Error('Invalid 2x2 sticker counts');
  const start=performance.now(),path=[],seen=new Set([state]);let expanded=0,visited=0,reason=null;
  const thresholds=[], table=buildNearGoal(), pattern=cornerPattern();
  function dfs(s,g,bound,last){
    visited++;
    if(visited>maxNodes||performance.now()-start>=timeoutMs){reason=visited>maxNodes?'Node limit':'Timeout';return Infinity;}
    const f=g+heuristic(s,table,pattern);if(f>bound)return f;
    if(s===GOAL)return -1;
    expanded++;let next=Infinity;
    for(const move of MOVES){
      if(move[0]===last)continue;
      const child=applySizedMove(s,2,move);
      if(seen.has(child))continue;
      seen.add(child);path.push(move);
      const r=dfs(child,g+1,bound,move[0]);
      if(r===-1)return -1;
      path.pop();seen.delete(child);
      if(reason)return Infinity;
      next=Math.min(next,r);
    }
    return next;
  }
  let bound=heuristic(state,table,pattern),solved=false;
  while(bound<=maxDepth&&!reason){
    thresholds.push(bound);
    const r=dfs(state,0,bound,'');
    if(r===-1){solved=true;break;}
    if(!Number.isFinite(r))break;
    bound=r;
  }
  const moves=solved?path.slice():[];
  const validated=solved&&moves.reduce((s,m)=>applySizedMove(s,2,m),state)===GOAL;
  return {algorithm:'IDA* 2x2',solved:validated,validated,moves,solutionLength:moves.length,nodesExpanded:expanded,nodesVisited:visited,executionTimeMs:performance.now()-start,thresholds,heuristicTableStates:table.size,cornerPatternStates:pattern.size,limitReason:validated?null:reason||'Depth limit or unreachable state'};
}
