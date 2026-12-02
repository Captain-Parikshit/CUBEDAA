import {solvedState,applySizedMoves} from './sizedCubeModel.js';
const colors='WGRBOY';
export function inspectReduction(state,size){
  if(![4,5].includes(size))throw new RangeError('Expected 4x4 or 5x5');
  if(typeof state!=='string'||state.length!==6*size*size||[...state].sort().join('')!==[...solvedState(size)].sort().join(''))throw new Error('Invalid sticker counts');
  const at=(f,r,c)=>state[f*size*size+r*size+c],m=size-1;
  const centers=[],edges=[];
  for(let f=0;f<6;f++){
    let correct=0;
    for(let r=1;r<m;r++)for(let c=1;c<m;c++)if(at(f,r,c)===colors[f])correct++;
    centers.push({face:f,correct,total:(size-2)**2,solved:correct===(size-2)**2});
  }
  // Group edge stickers by their physical cubie coordinates.
  const pieces=new Map();
  for(let f=0;f<6;f++)for(let r=0;r<size;r++)for(let c=0;c<size;c++){
    if((r===0||r===m)===(c===0||c===m))continue;
    const p=[[c,m,r],[0,m-r,c],[c,m-r,m],[m,m-r,m-c],[m-c,m-r,0],[c,0,m-r]][f];
    const key=p.join(',');
    if(!pieces.has(key))pieces.set(key,{p,stickers:[]});
    pieces.get(key).stickers.push([f,at(f,r,c)]);
  }
  const strips=new Map();
  for(const {p,stickers} of pieces.values()){
    const key=p.map(v=>v===0||v===m?v:'*').join(',');
    if(!strips.has(key))strips.set(key,[]);
    strips.get(key).push(stickers.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join(''));
  }
  for(const [position,parts] of strips)edges.push({position,parts,paired:parts.length===size-2&&parts.every(p=>p===parts[0])});
  return {centers,edges,centersSolved:centers.every(c=>c.solved),edgesPaired:edges.length===12&&edges.every(e=>e.paired)};
}
export function projectReducedCube(state,size){
  const status=inspectReduction(state,size);
  if(!status.centersSolved||!status.edgesPaired)throw new Error('Centers and edges must be reduced first');
  const indices=[0,1,size-1];
  let result='';
  for(let f=0;f<6;f++)for(const r of indices)for(const c of indices)result+=state[f*size*size+r*size+c];
  return result;
}
export function validateLargeSolution(state,size,moves){
  return applySizedMoves(state,size,moves)===solvedState(size);
}
