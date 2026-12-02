// Size-aware facelet model. Coordinates are integer grid indices, not world units.
export const COLORS = 'WGRBOY';
const faces = 'ULFRBD';
const normals = [[0,1,0],[-1,0,0],[0,0,1],[1,0,0],[0,0,-1],[0,-1,0]];
const cache = new Map();
export function solvedState(size) {
  if (![2,3,4,5].includes(size)) throw new RangeError('Unsupported cube size');
  return [...COLORS].map(c => c.repeat(size*size)).join('');
}
function geometry(n) {
  const m=n-1, out=[];
  for(let f=0;f<6;f++) for(let r=0;r<n;r++) for(let c=0;c<n;c++) {
    const p=[[c,m,r],[0,m-r,c],[c,m-r,m],[m,m-r,m-c],[m-c,m-r,0],[c,0,m-r]][f];
    out.push([p,normals[f]]);
  }
  return out;
}
function permutation(n,face,width) {
  const key=[n,face,width].join(':');
  if(cache.has(key)) return cache.get(key);
  const g=geometry(n), lookup=new Map(g.map(([p,v],i)=>[p.concat(v).join(','),i]));
  const normal=normals[faces.indexOf(face)], axis=normal.findIndex(x=>x!==0), sign=normal[axis], m=n-1;
  const a=(axis+1)%3,b=(axis+2)%3;
  const perm=g.map(([p,v],i)=>{
    if(sign>0 ? p[axis]<n-width : p[axis]>=width) return i;
    const q=p.slice(), w=v.slice();
    q[a]=sign>0?p[b]:m-p[b]; q[b]=sign>0?m-p[a]:p[a];
    w[a]=sign*v[b]; w[b]=-sign*v[a];
    return lookup.get(q.concat(w).join(','));
  });
  cache.set(key,perm); return perm;
}
export function applySizedMove(state,size,move) {
  if(typeof state!=='string'||state.length!==solvedState(size).length) throw new Error('Invalid state length');
  const match=/^([2-4]?)([ULFRBD])(w?)(2|')?$/.exec(move);
  if(!match|| (match[1]&&!match[3])) throw new Error('Invalid move: '+move);
  const width=match[3]?Number(match[1]||2):1;
  if(width>=size) throw new Error('Move width must be smaller than cube size');
  const perm=permutation(size,match[2],width);
  const turns=match[4]==='2'?2:match[4]==="'"?3:1;
  for(let t=0;t<turns;t++){const next=[]; for(let i=0;i<perm.length;i++) next[perm[i]]=state[i]; state=next.join('');}
  return state;
}
export function applySizedMoves(state,size,moves) {
  return moves.reduce((s,m)=>applySizedMove(s,size,m),state);
}
export function invertSizedMove(move) {
  return move.endsWith('2')?move:move.endsWith("'")?move.slice(0,-1):move+"'";
}
