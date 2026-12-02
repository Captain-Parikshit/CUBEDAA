import {solvedState,applySizedMove} from './sizedCubeModel.js';
const moves=[...'ULFRBD'].flatMap(f=>['',"'",'2'].map(s=>f+s));
const goal=solvedState(2);
// Track four distinct corner pieces by their twelve unique sticker positions.
// The projection commutes with every face turn, so BFS distances are admissible.
const groups=[[0,4,17],[1,13,16],[2,5,8],[3,9,12]];
const selected=groups.flat();
const marker='abcdefghijkl';
const seed=Array(24).fill('.');
selected.forEach((p,i)=>seed[p]=marker[i]);
const root=seed.join('');
let table;
export function cornerPattern(){
  if(table)return table;
  const distances=new Map([[root,0]]),queue=[root];
  for(let i=0;i<queue.length;i++){
    const s=queue[i],d=distances.get(s);
    for(const move of moves){
      const next=applySizedMove(s,2,move);
      if(!distances.has(next)){distances.set(next,d+1);queue.push(next);}
    }
  }
  table=distances;return table;
}
// Facelet indices grouped by physical corner in ULFRBD ordering.
const corners=[[0,4,17],[1,13,16],[2,5,8],[3,9,12],[20,7,10],[21,11,14],[22,6,19],[23,15,18]];
export function projectCorners(state){
  const out=Array(24).fill('.');
  for(let k=0;k<groups.length;k++){
    const g=groups[k],colors=g.map(i=>goal[i]);
    const target=corners.find(c=>c.map(i=>state[i]).sort().join('')===colors.slice().sort().join(''));
    if(!target)throw new Error('Invalid corner pieces');
    colors.forEach((color,j)=>out[target.find(i=>state[i]===color)]=marker[k*3+j]);
  }
  return out.join('');
}
