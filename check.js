// Checks every tiling: no gaps, no overlaps, and whole faces meeting whole faces. Run: node check.js
const G=require('./geom.js');
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
let seed=1;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
let failed=0;
for(const t of G.TILINGS)for(const mode of (t.modes||[0]).map((_,i)=>i))for(const s of [1/3,0.6,1,1.7,3]){
  const B=G.build(t.id,mode), M=G.stretcher(B,s), T=G.stretch(B,s);
  const U=G.stretcher(B,1/s), cells=G.patch(B,5.5).map(c=>({p:M(c.p),q:T.cells[B.cells.indexOf(c.q)]}));
  // M stretches, U undoes it. Points and faces are picked in unstretched space.
  // 1. Random points near the middle must be inside exactly one cell.
  let gaps=0,overlaps=0;const N=20000;
  for(let n=0;n<N;n++){
    const x=M([rnd()*4-2,rnd()*4-2,rnd()*4-2]);let hits=0;
    for(const c of cells){
      const d=[x[0]-c.p[0],x[1]-c.p[1],x[2]-c.p[2]];
      if(c.q.planes.every(p=>dot(p,d)<p[3]+1e-9))hits++;
    }
    if(hits===0)gaps++;if(hits>1)overlaps++;
  }
  // 2. Every face near the middle must be shared, corner for corner, by exactly two cells.
  const faces=new Map();
  for(const c of cells)for(const f of c.q.faces){
    const pts=f.map(i=>c.q.v[i].map((v,k)=>v+c.p[k]));
    const key=pts.map(p=>p.map(v=>(Math.round(v*1e4)||0)).join()).sort().join('|');
    const e=faces.get(key)||{n:0,r:Math.max(...pts.map(p=>Math.hypot(...U(p))))};e.n++;faces.set(key,e);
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
  // How many differently shaped cells of each kind there are (mirror images count as one).
  const shapeCount=T.types.map((n,i)=>new Set(T.cells.filter(k=>k.type===i).map(k=>k.v.flatMap((a,m)=>k.v.slice(m+1).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]).toFixed(3))).sort().join())).size);
  if(t.id==='disphenoid'&&mode===1){
    const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    const isDis=k=>[[0,1,2,3],[0,2,1,3],[0,3,1,2]].every(([a,b,c,e])=>Math.abs(d(k.v[a],k.v[b])-d(k.v[c],k.v[e]))<1e-6);
    const n=T.cells.filter(k=>k.type===0).length;
    if(!T.cells.filter(k=>k.type===0).every(isDis)||(Math.abs(s-1)>.01&&T.cells.filter(k=>k.type===1).some(isDis))){failed++;console.log('FAIL disphenoid labels');}
    else console.log(`     true disphenoids: ${n} of ${T.cells.length}`);
  }
  // The numbers in the side panel: corners - edges + faces = 2, and each face's angles add up.
  for(const k of T.cells){
    const d=G.describe(k,G.shortestEdge(B));
    const good=d.V-d.E+d.F===2&&d.faces.reduce((s,f)=>s+f.count,0)===d.F&&d.faces.every(f=>Math.abs(f.angles.reduce((a,b)=>a+b,0)-(f.n-2)*180)<1e-6);
    if(!good){failed++;console.log('FAIL numbers',t.id,s);break;}
  }
  if(s===1&&!mode)for(let i=0;i<T.types.length;i++){const d=G.describe(T.cells.find(k=>k.type===i),G.shortestEdge(B));
    console.log(`     ${T.types[i]}: F${d.F} V${d.V} E${d.E}; ${d.faces.map(f=>f.count+' '+f.name+' ['+f.angles.map(a=>a.toFixed(1))+']').join('; ')}; dihedral ${d.dihedrals.map(x=>x.deg+'x'+x.count)}`);}
  console.log(`${ok?'PASS':'FAIL'} ${t.id}${mode?' mode '+mode:''} at ${s.toFixed(2)}, shapes per kind ${shapeCount}: points ${N}, gaps ${gaps}, overlaps ${overlaps}; inner faces ${inner}, unmatched ${bad}; unit ${unit.toFixed(4)} vs cells ${sum.toFixed(4)}\n   ${shapes.join('; ')}`);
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
