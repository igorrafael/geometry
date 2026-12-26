// Checks every tiling: no gaps, no overlaps, and whole faces meeting whole faces. Run: node check.js
const G=require('./geom.js');
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
let seed=1;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
let failed=0;
for(const t of G.TILINGS){
  const T=G.build(t.id), cells=G.patch(T,5.5);
  // 1. Random points near the middle must be inside exactly one cell.
  let gaps=0,overlaps=0;const N=20000;
  for(let n=0;n<N;n++){
    const x=[rnd()*4-2,rnd()*4-2,rnd()*4-2];let hits=0;
    for(const c of cells){
      const d=[x[0]-c.p[0],x[1]-c.p[1],x[2]-c.p[2]];
      if(dot(d,d)<9&&c.q.planes.every(p=>dot(p,d)<p[3]+1e-9))hits++;
    }
    if(hits===0)gaps++;if(hits>1)overlaps++;
  }
  // 2. Every face near the middle must be shared, corner for corner, by exactly two cells.
  const faces=new Map();
  for(const c of cells)for(const f of c.q.faces){
    const pts=f.map(i=>c.q.v[i].map((v,k)=>v+c.p[k]));
    const key=pts.map(p=>p.map(v=>(Math.round(v*1e4)||0)).join()).sort().join('|');
    const e=faces.get(key)||{n:0,r:Math.max(...pts.map(p=>Math.hypot(...p)))};e.n++;faces.set(key,e);
  }
  let inner=0,bad=0;
  for(const e of faces.values())if(e.r<3){inner++;if(e.n!==2)bad++;}
  // 3. Volumes in one repeating unit add up to the unit's volume.
  const [a,b,c]=T.basis;
  const unit=Math.abs(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]));
  const sum=T.cells.reduce((s,k)=>s+k.vol,0);
  const ok=!gaps&&!overlaps&&!bad&&inner>0&&Math.abs(sum-unit)<1e-4;
  if(!ok)failed++;
  const shapes=T.types.map((n,i)=>{const k=T.cells.find(k=>k.type===i);
    const c={};k.faces.forEach(f=>c[f.length]=(c[f.length]||0)+1);
    return `${n}: faces ${JSON.stringify(c)} vol ${k.vol.toFixed(4)} x${T.cells.filter(k=>k.type===i).length}`;});
  console.log(`${ok?'PASS':'FAIL'} ${t.id}: points ${N}, gaps ${gaps}, overlaps ${overlaps}; inner faces ${inner}, unmatched ${bad}; unit ${unit.toFixed(4)} vs cells ${sum.toFixed(4)}\n   ${shapes.join('; ')}`);
}
console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
