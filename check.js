// Checks every tiling: no gaps, no overlaps, and whole faces meeting whole faces. Run: node check.js
const G=require('./geom.js');
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
let seed=1;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
let failed=0;
const SETTINGS=[{},{x:3},{y:1/3},{z:1.7},{x:.6,y:2,z:.4},{x:1.5,y:1.5,z:.5}];
// `node check.js id...` checks only those tilings.
const only=process.argv.slice(2);
for(const t of G.TILINGS.filter(t=>!only.length||only.includes(t.id)))for(const s of t.id==='disphenoid'?[...SETTINGS,{d:1/3},{d:2.5},{x:2,d:.5}]:SETTINGS){
  const label=Object.entries(s).map(([k,v])=>k+'='+v.toFixed(2)).join(' ')||'as built';
  const B=G.build(t.id), M=G.stretcher(B,s), T=G.stretch(B,s);
  const U=G.stretcher(B,s,true), cells=G.patch(B,5.5).map(c=>({p:M(c.p),q:T.cells[B.cells.indexOf(c.q)]}));
  // M stretches, U undoes it. Points and faces are picked in unstretched space.
  // 1. Random points near the middle must be inside exactly one cell.
  let gaps=0,overlaps=0,inner4=0;const N=20000;
  for(let n=0;n<N;n++){
    const x=M([rnd()*4-2,rnd()*4-2,rnd()*4-2]);let hits=0;
    for(const c of cells){
      const d=[x[0]-c.p[0],x[1]-c.p[1],x[2]-c.p[2]];
      if(G.contains(c.q,d)){
        // In the carved octahedra the four inner tetrahedra overlap on purpose, but never the leftover.
        if((B.id==='carved'||B.id==='dented')&&c.q.type===2)inner4++;else hits++;
      }
    }
    if(B.id==='carved'||B.id==='dented'){if(inner4){hits++;if(hits>1)hits=2;}inner4=0;}
    if(hits===0)gaps++;if(hits>1)overlaps++;
  }
  // 2. Every face near the middle must be shared, corner for corner, by exactly two cells.
  const faces=new Map();
  for(const c of cells)for(const f of c.q.faces){
    const pts=f.map(i=>c.q.v[i].map((v,k)=>v+c.p[k]));
    const key=pts.map(p=>p.map(v=>(Math.round(v*1e4)||0)).join()).sort().join('|');
    const e=faces.get(key)||{n:0,r:Math.max(...pts.map(p=>Math.hypot(...U(p))))};e.n++;if(c.q.type===1)e.tet=true;faces.set(key,e);
  }
  let inner=0,bad=0;
  for(const e of faces.values())if(e.r<3&&(!B.edge||(B.id!=='offset'&&e.tet))){inner++;if(e.n!==2)bad++;}
  // 3. Volumes in one repeating unit add up to the unit's volume.
  const [a,b,c]=T.basis;
  const unit=Math.abs(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]));
  let sum=T.cells.reduce((s,k)=>s+k.vol,0);
  if(B.id==='carved'||B.id==='dented'){
    // The hollowed solids take the unit's volume less the tetrahedra between them. Of one such solid, the
    // leftover is 3/11 (octahedron) or 351/1265 (truncated), and each inner tetrahedron 1/4 or 1/23.
    const vols=t=>T.cells.filter(k=>k.type===t).map(k=>k.vol), left=vols(0);
    const solid=(unit-vols(1).reduce((a,b)=>a+b))/left.length;
    const [share,tet]=B.id==='carved'?[3/11,1/4]:[351/1265,1/23];
    // The flat tetrahedron under each triangle face of a truncated one is 2/7 of a regular one.
    const flat=B.id==='dented'?vols(3).every(v=>Math.abs(v-solid*2/7/23)<1e-6):true;
    sum=flat&&left.every(v=>Math.abs(v-solid*share)<1e-5)&&vols(2).every(v=>Math.abs(v-solid*tet)<1e-6)?unit:0;
  }
  // The offset tetrahedra's bipyramids do not all meet face to face, so only points and volume count there.
  const ok=!gaps&&!overlaps&&!bad&&(inner>0||B.id==='offset')&&Math.abs(sum-unit)<1e-4;
  if(!ok)failed++;
  const shapes=T.types.map((n,i)=>{const k=T.cells.find(k=>k.type===i);
    const c={};k.faces.forEach(f=>c[f.length]=(c[f.length]||0)+1);
    return `${n}: faces ${JSON.stringify(c)} vol ${k.vol.toFixed(4)} x${T.cells.filter(k=>k.type===i).length}`;});
  // How many differently shaped cells of each kind there are (mirror images count as one).
  const shapeCount=T.types.map((n,i)=>new Set(T.cells.filter(k=>k.type===i).map(k=>k.v.flatMap((a,m)=>k.v.slice(m+1).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]).toFixed(3))).sort().join())).size);
  // A cell of the disphenoid tiling is a disphenoid when its two long-edge axes are scaled alike.
  if(t.id==='disphenoid'&&!s.d){
    const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    const {x=1,y=1,z=1}=s, alike=[x===y,x===z,y===z];
    for(const k of T.cells){
      const is=[[0,1,2,3],[0,2,1,3],[0,3,1,2]].every(([a,b,c,e])=>Math.abs(d(k.v[a],k.v[b])-d(k.v[c],k.v[e]))<1e-6);
      if(is!==alike[k.type]){failed++;console.log('FAIL disphenoid labels',label,k.type);break;}
    }
  }
  console.log(`${ok?'PASS':'FAIL'} ${t.id} at ${label}, shapes per kind ${shapeCount}: points ${N}, gaps ${gaps}, overlaps ${overlaps}; inner faces ${inner}, unmatched ${bad}; unit ${unit.toFixed(4)} vs cells ${sum.toFixed(4)}\n   ${shapes.join('; ')}`);
}
// The paper's sheets: right areas, boundary on the walls, and mirrored copies joining up without a seam.
const S=require('./surf.js');
{
  const T=G.build('smyth'),mid=T.cells[0].at;
  for(const [k,paper] of [['A',0.781700961],['B',0.639630786],['C',0.639630786]]){
    const d=S.disk(k,16),bary=d.pts.map(S.bary),m=16;
    const rim=d.pts.map((_,x)=>x).filter(x=>{const i=x%(m+1),j=x/(m+1)|0;return !i||!j||i===m||j===m;});
    const onWalls=rim.every(x=>Math.min(...bary[x].map(Math.abs))<1e-4);
    const seen=[];
    for(const c of G.patch(T,4)){
      const labels=c.q.v.map(v=>G.label([0,1,2].map(i=>Math.round((v[i]+c.p[i]+mid[i])/T.scale))));
      if([...labels].sort().join('')!=='0123'){failed++;console.log('FAIL labels',labels);break;}
      const pts=G.carry(bary,labels,c.q.v);
      for(const x of rim)seen.push({p:pts[x].map((v,i)=>v+c.p[i]),c});
    }
    // Every rim point near the middle must be met by the sheet in another cell.
    const inner=seen.filter(a=>Math.hypot(...a.p)<2);
    const lonely=inner.filter(a=>!seen.some(b=>b.c!==a.c&&Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2])<3e-4)).length;
    const area=S.area(S.disk(k,48)), ok=onWalls&&!lonely&&Math.abs(area-paper)<3e-4;
    if(!ok)failed++;
    console.log(`${ok?'PASS':'FAIL'} sheet ${k}: area ${area.toFixed(5)} vs paper ${paper.toFixed(5)}; rim on walls ${onWalls}; rim points ${inner.length}, without a neighbour ${lonely}`);
  }
}
// The page must ask for this exact version of the scripts (python3 stamp.py).
{
  const fs=require('fs'),h=require('crypto').createHash('sha1');
  for(const n of ['geom.js','surf.js','viewer.js'])h.update(fs.readFileSync(__dirname+'/'+n));
  const v=h.digest('hex').slice(0,8), tags=fs.readFileSync(__dirname+'/index.html','utf8').split('.js?v='+v+'"').length-1;
  if(tags!==3){failed++;console.log('FAIL script versions are stale: run python3 stamp.py');}
}
console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
