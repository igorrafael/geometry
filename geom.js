// Geometry of the honeycombs. No dependencies; used by the viewer (browser) and check.js (node).
(function (root) {
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/Math.hypot(...a));

// Convex hull of a small point set: faces (vertex loops, counter-clockwise from outside), planes, volume.
function hull(verts){
  const faces=[], planes=[], seen=new Set(), n=verts.length;
  const mid=mul(verts.reduce(add,[0,0,0]),1/n);
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
    let nn=cross(sub(verts[j],verts[i]),sub(verts[k],verts[i]));
    if(Math.hypot(...nn)<1e-7)continue;
    nn=norm(nn);
    if(dot(nn,sub(verts[i],mid))<0)nn=mul(nn,-1);
    const d=dot(nn,verts[i]);
    if(verts.some(v=>dot(nn,v)-d>1e-6))continue;
    const on=[];verts.forEach((v,m)=>{if(Math.abs(dot(nn,v)-d)<1e-6)on.push(m)});
    const key=on.join(',');if(seen.has(key))continue;seen.add(key);
    const c=mul(on.reduce((s,m)=>add(s,verts[m]),[0,0,0]),1/on.length);
    const u=norm(sub(verts[on[0]],c)), w=cross(nn,u);
    on.sort((a,b)=>Math.atan2(dot(sub(verts[a],c),w),dot(sub(verts[a],c),u))-Math.atan2(dot(sub(verts[b],c),w),dot(sub(verts[b],c),u)));
    faces.push(on);planes.push([...nn,d]);
  }
  let vol=0;
  for(const f of faces)for(let i=1;i+1<f.length;i++)vol+=dot(sub(verts[f[0]],mid),cross(sub(verts[f[i]],mid),sub(verts[f[i+1]],mid)))/6;
  return {faces,planes,vol};
}

// A solid that may not be convex, from its faces (consistently wound, seen from outside).
function solid(v,loops){
  const planes=[],faces=[];let vol=0;
  for(let f of loops){
    let n=[0,0,0];f.forEach((a,i)=>{n=add(n,cross(v[a],v[f[(i+1)%f.length]]));});
    n=norm(n);
    // Start a dented face at its dent, so that triangles fanned from the first corner stay inside it.
    const dent=f.findIndex((b,i)=>dot(cross(sub(v[b],v[f[(i+f.length-1)%f.length]]),sub(v[f[(i+1)%f.length]],v[b])),n)<-1e-9);
    if(dent>0)f=[...f.slice(dent),...f.slice(0,dent)];
    faces.push(f);planes.push([...n,dot(n,v[f[0]])]);
    for(let i=1;i+1<f.length;i++)vol+=dot(v[f[0]],cross(v[f[i]],v[f[i+1]]))/6;
  }
  return {faces,planes,vol,concave:true};
}
// Is point p (relative to the cell) inside the solid? Counts the faces a ray from p passes through.
function contains(k,p){
  if(!k.concave)return k.planes.every(q=>dot(q,p)<q[3]+1e-9);
  return hits(k,p,[.5377,.6123,.5791]).length%2===1;
}
// Distances along dir from o to every face of the solid it passes through.
function hits(k,o,dir){
  const out=[];
  for(const f of k.faces)for(let i=1;i+1<f.length;i++){
    const a=k.v[f[0]],e=sub(k.v[f[i]],a),g=sub(k.v[f[i+1]],a),h=cross(dir,g),det=dot(e,h);
    if(Math.abs(det)<1e-10)continue;
    const s=sub(o,a),u=dot(s,h)/det,q=cross(s,e),w=dot(dir,q)/det;
    if(u<0||w<0||u+w>1)continue;
    const t=dot(g,q)/det;if(t>0)out.push(t);
  }
  return out;
}

// What an octahedron has left after regular tetrahedra, built inward on four alternate faces, are taken
// out of it. The four tetrahedra overlap. The rest is four equal parts touching at the octahedron's corners.
function leftover(){
  const E=1/8,Q=1/4,A=3/11,B=1/11,T=1/3;
  // The part lying on the face x+y+z=-1.
  const part=[[Q,E,E],[A,A,B],[T,T,T],[A,B,A],[1,0,0],[0,1,0],[0,0,1],[E,E,Q],[E,Q,E],[B,A,A]].map(p=>p.map(x=>x?-x:0));
  const loops=[[4,6,5],[0,4,5,8,1],[0,3,7,6,4],[5,6,7,9,8],[0,1,2,3],[1,8,9,2],[2,9,7,3]];
  const v=[],faces=[];
  const id=p=>{let i=v.findIndex(q=>Math.hypot(...sub(p,q))<1e-9);if(i<0)i=v.push(p)-1;return i;};
  for(const s of [[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]]){
    const at=part.map(p=>id(p.map((x,i)=>x*s[i])));
    for(const f of loops)faces.push(f.map(i=>at[i]));
  }
  return {v,faces};
}

// The same idea for a truncated tetrahedron: each hexagon is cut into six triangles, and a regular
// tetrahedron is built inward on every one of those and on each of the four triangle faces. A triangle
// on an edge between two hexagons shares its tetrahedron with the triangle across that edge, so there
// are 22 tetrahedra in all, many of them overlapping.
function dented(tr){
  const h=hull(tr), tets=[], seen=new Set();
  for(const [fi,f] of h.faces.entries()){
    const P=f.map(i=>tr[i]), mid=mul(P.reduce(add,[0,0,0]),1/f.length), n=h.planes[fi].slice(0,3);
    const bases=f.length===6?P.map((p,i)=>[mid,p,P[(i+1)%6]]):[P];
    for(const base of bases){
      const edge=Math.hypot(...sub(base[1],base[2]));
      const tip=sub(mul(base.reduce(add,[0,0,0]),1/3),mul(n,edge*Math.sqrt(2/3)));
      const v=[...base,tip], key=v.map(p=>p.map(x=>Math.round(x*1e4)||0).join()).sort().join('|');
      if(!seen.has(key)){seen.add(key);tets.push(v);}
    }
  }
  return tets;
}
// What is left of the truncated tetrahedron with corners (3,1,1) and so on: a single piece. Worked out
// once by cutting it along every face of the 22 tetrahedra; corners are whole numbers over 30030.
const DENT_V=[[-30030,-15015,15015],[-30030,-16170,20790],[-46410,-13650,24570],[-50050,-10010,10010],[-19734,-23166,45474],[-13650,-24570,46410],[-16170,-20790,30030],[-13650,-19110,19110],[30030,-30030,30030],[-30030,-30030,90090],[19110,-19110,-13650],[30030,-20790,-16170],[46410,-24570,-13650],[45474,-23166,-19734],[90090,-30030,-30030],[24570,-13650,-46410],[20790,-16170,-30030],[15015,-15015,-30030],[10010,-10010,-50050],[-19110,-19110,46410],[-23166,-19734,45474],[-24570,-13650,46410],[-10010,-10010,50050],[-30030,-90090,30030],[-19734,-45474,23166],[-19110,-46410,19110],[-15015,-15015,30030],[-10010,-10010,10010],[-15015,-30030,15015],[-16170,-30030,20790],[-30030,30030,30030],[-19110,-13650,19110],[-20790,-16170,30030],[-10010,-50050,10010],[-13650,-46410,24570],[-30030,90090,-30030],[-23166,45474,-19734],[-24570,46410,-13650],[-20790,30030,-16170],[-19110,19110,-13650],[-15015,15015,-30030],[-16170,20790,-30030],[-13650,24570,-46410],[-10010,10010,-50050],[-46410,-19110,19110],[-45474,-19734,23166],[-90090,-30030,30030],[30030,30030,-30030],[-30030,-30030,-30030],[-19110,-19110,13650],[-30030,-20790,16170],[-46410,-24570,13650],[-45474,-23166,19734],[30030,-30030,-90090],[19734,-23166,-45474],[13650,-24570,-46410],[16170,-20790,-30030],[13650,-19110,-19110],[50050,-10010,-10010],[30030,-15015,-15015],[30030,-16170,-20790],[46410,-13650,-24570],[-20790,-30030,16170],[-23166,-45474,19734],[-24570,-46410,13650],[13650,19110,19110],[16170,30030,20790],[13650,46410,24570],[19734,45474,23166],[30030,90090,30030],[46410,24570,13650],[30030,20790,16170],[30030,15015,15015],[50050,10010,10010],[90090,30030,30030],[45474,19734,23166],[46410,13650,24570],[30030,16170,20790],[19110,13650,19110],[10010,50050,10010],[15015,30030,15015],[20790,30030,16170],[24570,46410,13650],[-19110,13650,-19110],[-20790,16170,-30030],[-24570,13650,-46410],[-23166,19734,-45474],[-30030,30030,-90090],[-10010,50050,-10010],[-13650,46410,-24570],[-16170,30030,-20790],[-15015,30030,-15015],[45474,-19734,-23166],[46410,-19110,-19110],[20790,-30030,-16170],[15015,-30030,-15015],[10010,-10010,-10010],[23166,-45474,-19734],[30030,-90090,-30030],[19110,-46410,-19110],[24570,-46410,-13650],[10010,-50050,-10010],[19110,-13650,-19110],[-13650,19110,-19110],[-19734,45474,-23166],[-46410,24570,-13650],[-30030,20790,-16170],[-30030,15015,-15015],[-50050,10010,-10010],[23166,-19734,-45474],[19110,-19110,-46410],[16170,-30030,-20790],[13650,-46410,-24570],[19734,-45474,-23166],[-90090,30030,-30030],[-45474,19734,-23166],[-46410,13650,-24570],[-30030,16170,-20790],[30030,30030,90090],[20790,16170,30030],[24570,13650,46410],[23166,19734,45474],[23166,45474,19734],[19110,19110,13650],[10010,10010,50050],[15015,15015,30030],[16170,20790,30030],[13650,24570,46410],[-19110,46410,-19110],[-45474,23166,-19734],[-46410,19110,-19110],[-10010,10010,-10010],[-19110,19110,-46410],[-19734,23166,-45474],[19734,23166,45474],[45474,23166,19734],[46410,19110,19110],[19110,46410,19110],[10010,10010,10010],[19110,19110,46410]];
const DENT_F=[[0,1,2,3],[4,5,6,7,8,9],[8,10,11,12,13,14],[15,16,17,18],[4,19,20,21,22,5],[9,19,4],[23,24,25],[6,26,27,28,29,7],[9,30,31,32,21,20],[29,28,33,34],[30,35,36,37,38,39],[40,41,42,43],[9,20,19],[44,45,46],[0,27,26,32,31,1],[8,30,9],[8,14,47],[30,47,35],[46,48,49,50,51,52],[21,32,26,22],[48,53,54,55,56,57],[58,59,60,61],[2,45,44,52,51,3],[44,46,52],[0,50,49,62,28,27],[25,63,23],[1,31,30,46,45,2],[28,62,64,33],[30,65,66,67,68,69],[70,71,72,73],[30,48,46],[47,53,48],[30,69,47],[0,3,51,50],[7,29,34,24,23,8],[8,74,75,76,77,78],[79,80,81,82],[23,63,64,62,49,48],[5,22,26,6],[48,83,84,85,86,87],[88,89,90,91],[24,34,33,64,63,25],[8,23,48],[47,48,87],[8,47,74],[12,58,61,92,93,13],[13,93,14],[10,94,95,96,59,11],[97,98,99],[94,100,101,95],[14,92,61,60,102,47],[35,47,103,90,89,104],[105,106,107,108],[14,93,92],[53,109,110],[16,102,60,59,96,17],[48,57,111,112,113,98],[12,11,59,58],[48,114,115,116,117,83],[37,88,91,38],[8,48,98],[30,114,48],[8,118,30],[8,98,97,100,94,10],[17,56,55,18],[8,78,119,120,121,118],[67,66,80,79],[97,99,113,112,101,100],[98,113,99],[17,96,95,111,57,56],[54,53,110],[95,101,112,111],[15,109,53,47,102,16],[47,69,122,82,81,123],[124,125,126,127],[18,55,54,110,109,15],[36,128,104,89,88,37],[35,128,36],[114,129,130],[38,91,131,107,106,39],[35,104,128],[87,132,133],[40,131,91,90,103,41],[30,39,106,105,129,114],[40,43,85,84],[72,77,76,73],[30,118,134,127,126,65],[108,116,115,130,129,105],[115,114,130],[86,132,87],[40,84,83,117,107,131],[107,117,116,108],[41,103,47,87,133,42],[47,123,71,70,135,74],[124,120,119,125],[42,133,132,86,85,43],[73,76,75,136,135,70],[74,135,136],[69,137,122],[71,123,81,80,138,72],[75,74,136],[72,138,125,119,78,77],[118,121,139],[67,79,82,122,137,68],[68,137,69],[118,139,134],[65,126,125,138,80,66],[124,127,134,139,121,120]];

// `cut` is the plane of the flat cross-section shown in the selector.
// A tiling = lattice basis + list of cells {v: vertices, at: position in the unit, type, shade}.
const cell=(v,at,type,shade=0)=>({v,at,type,shade});
const signs=[-1,1];
const axisPts=r=>[[r,0,0],[-r,0,0],[0,r,0],[0,-r,0],[0,0,r],[0,0,-r]];
const tetPts=s=>[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(p=>mul(p,s));

// Power-diagram (weighted Voronoi) cells for sites in a periodic lattice.
function voronoi(basis,sites){
  const nb=[];
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
    const t=add(add(mul(basis[0],i),mul(basis[1],j)),mul(basis[2],k));
    sites.forEach(s=>nb.push({p:add(s.p,t),w:s.w||0}));
  }
  return sites.map(s=>{
    const w=s.w||0;
    let pl=[];
    for(const q of nb){
      const r=sub(q.p,s.p), l=Math.hypot(...r);
      if(l<1e-9)continue;
      pl.push([r[0]/l,r[1]/l,r[2]/l,(l*l+w-q.w)/(2*l)]);
    }
    pl.sort((a,b)=>a[3]-b[3]);pl=pl.slice(0,40);
    const vs=[];
    for(let i=0;i<pl.length;i++)for(let j=i+1;j<pl.length;j++){
      const a=pl[i],b=pl[j],ab=cross(a,b);
      for(let k=j+1;k<pl.length;k++){
        const c=pl[k],det=dot(ab,c);
        if(Math.abs(det)<1e-7)continue;
        const x=mul(add(add(mul(cross(b,c),a[3]),mul(cross(c,a),b[3])),mul(ab,c[3])),1/det);
        if(pl.some(q=>dot(q,x)-q[3]>1e-7))continue;
        if(!vs.some(v=>Math.hypot(...sub(v,x))<1e-5))vs.push(x);
      }
    }
    return cell(vs,s.p,s.type||0,s.shade||0);
  });
}

function weairePhelan(){
  const B=[[2,0,0],[0,2,0],[0,0,2]];
  const corner=[[0,0,0],[1,1,1]];
  const face=[[.5,0,1],[1.5,0,1],[1,.5,0],[1,1.5,0],[0,1,.5],[0,1,1.5]];
  const make=w=>voronoi(B,[...corner.map((p,i)=>({p,w:0,type:0,shade:i})),...face.map((p,i)=>({p,w,type:1,shade:i>>1}))]);
  // Choose the weight that gives both shapes the same volume.
  let lo=-.3,hi=.6;
  for(let i=0;i<30;i++){const m=(lo+hi)/2,c=make(m);if(hull(c[2].v).vol>hull(c[0].v).vol)hi=m;else lo=m;}
  return {basis:B,cells:make((lo+hi)/2)};
}

const R3=Math.sqrt(3);

const TILINGS=[
 {id:'tetoct',cut:{n:[1,1,1],off:0},name:'Tetrahedra + octahedra',types:['Octahedron','Tetrahedron'],
  note:'Two tetrahedra for every octahedron. Six octahedra and eight tetrahedra meet at each corner.',
  make:()=>{
    const basis=[[0,1,1],[1,0,1],[1,1,0]];
    const c=[cell(axisPts(1),[1,0,0],0)];
    c.push(cell(tetPts(-.5),[.5,.5,.5],1,0),cell(tetPts(.5),[1.5,.5,.5],1,1));
    return {basis,cells:c};
  }},
 {id:'carved',cut:{n:[0,0,1],off:0.12},name:'Octahedra carved by tetrahedra',types:['Leftover shape','Tetrahedron between octahedra','Tetrahedron inside an octahedron'],
  note:'Tetrahedra + octahedra, with each octahedron swapped for four regular tetrahedra built inward on alternate faces, plus the leftover shape. The four overlap: each tip reaches the middle of the opposite face, so together they fill 8/11 of the octahedron. The leftover is the other 3/11: four equal parts that touch only at the octahedron\'s corners, with volume √2/11 ≈ 0.1286 when the edge is 1.',
  make:()=>{
    const basis=[[0,1,1],[1,0,1],[1,1,0]];
    const c=[{...cell(leftover().v,[1,0,0],0),faces:leftover().faces,keep:true}];
    c.push(cell(tetPts(-.5),[.5,.5,.5],1,0),cell(tetPts(.5),[1.5,.5,.5],1,1));
    for(const [i,s] of [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].entries())
      c.push({...cell([[s[0],0,0],[0,s[1],0],[0,0,s[2]],mul(s,-1/3)],[1,0,0],2,i),keep:true});
    // Sized as the plain honeycomb is: one octahedron and two tetrahedra to a repeating unit.
    return {basis,cells:c,count:3,edge:Math.SQRT2};
  }},
 {id:'quarter',cut:{n:[0,0,1],off:0.55},name:'Truncated tetrahedra + tetrahedra',types:['Truncated tetrahedron','Tetrahedron'],
  note:'The quarter cubic honeycomb. Small tetrahedra fill what the truncated ones leave.',
  make:()=>{
    const T=tetPts(1), neg=v=>v.map(p=>mul(p,-1));
    const tr=[];
    for(let i=0;i<3;i++)for(const x of signs)for(const y of signs)for(const z of signs)if(x*y*z===1){const v=[x,y,z];v[i]*=3;tr.push(v);}
    return {basis:[[0,4,4],[4,0,4],[4,4,0]],cells:[cell(tr,[0,0,0],0,0),cell(neg(tr),[2,2,6],0,1),cell(T,[2,2,2],1,0),cell(neg(T),[0,0,4],1,1)]};
  }},
 {id:'dented',cut:{n:[0,0,1],off:0.55},name:'Truncated tetrahedra filled from every face',types:['Leftover shape','Tetrahedron between truncated ones','Tetrahedron inside a truncated one'],
  note:'The truncated tetrahedra + tetrahedra pattern, with a regular tetrahedron built inward on each of the four triangle faces and on each of the six triangles every hexagon is cut into. That makes 22 per truncated tetrahedron: 6 sit on the edges where two hexagons meet and serve both, and many overlap. The leftover is what none of them reach: a single piece, 31519√2/60060 ≈ 0.742 in volume when the edge is 1.',
  make:()=>{
    const T=tetPts(1), neg=v=>v.map(p=>mul(p,-1));
    const tr=[];
    for(let i=0;i<3;i++)for(const x of signs)for(const y of signs)for(const z of signs)if(x*y*z===1){const v=[x,y,z];v[i]*=3;tr.push(v);}
    const left=DENT_V.map(p=>mul(p,1/30030)), cells=[];
    [[1,[0,0,0]],[-1,[2,2,6]]].forEach(([sign,at],shade)=>{
      // Turning inside out to make the mirrored one reverses the order round each face.
      const faces=sign>0?DENT_F:DENT_F.map(f=>[...f].reverse());
      cells.push({...cell(left.map(p=>mul(p,sign)),at,0,shade),faces,keep:true});
      dented(tr.map(p=>mul(p,sign))).forEach((t,i)=>cells.push({...cell(t,at,2,i%4),keep:true}));
    });
    cells.push(cell(T,[2,2,2],1,0),cell(neg(T),[0,0,4],1,1));
    return {basis:[[0,4,4],[4,0,4],[4,4,0]],cells,count:4,edge:2*Math.SQRT2};
  }},
 {id:'cubocta',cut:{n:[0,0,1],off:0.4},name:'Cuboctahedra + octahedra',types:['Cuboctahedron','Octahedron'],
  note:'The rectified cubic honeycomb: one cuboctahedron for each octahedron.',
  make:()=>{
    const co=[];
    for(const a of signs)for(const b of signs)co.push([a,b,0],[a,0,b],[0,a,b]);
    return {basis:[[2,0,0],[0,2,0],[0,0,2]],cells:[cell(co,[0,0,0],0),cell(axisPts(1),[1,1,1],1)]};
  }},
 {id:'truncoct',cut:{n:[0,0,1],off:0.02},name:'Truncated octahedra',types:['Truncated octahedron'],
  note:'Kelvin\'s foam: the nearest-point cells of a body-centred lattice.',
  make:()=>{const B=[[-1,1,1],[1,-1,1],[1,1,-1]];return {basis:B,cells:voronoi(B,[{p:[0,0,0]}])};}},
 {id:'rhombic',cut:{n:[0,0,1],off:0.02},name:'Rhombic dodecahedra',types:['Rhombic dodecahedron'],
  note:'How equal spheres packed face-centred swell to fill space. 12 rhombus faces.',
  make:()=>{const B=[[0,1,1],[1,0,1],[1,1,0]];return {basis:B,cells:voronoi(B,[{p:[0,0,0]}])};}},
 {id:'trapezo',cut:{n:[1,0,0],off:0.2},name:'Trapezo-rhombic dodecahedra',types:['Trapezo-rhombic dodecahedron'],
  note:'The twisted cousin of the rhombic dodecahedron, from hexagonal close packing.',
  make:()=>{const h=Math.sqrt(2/3),B=[[1,0,0],[.5,R3/2,0],[0,0,2*h]];
    return {basis:B,cells:voronoi(B,[{p:[0,0,0],shade:0},{p:[.5,R3/6,h],shade:1}])};}},
 {id:'elongated',cut:{n:[1,1,0],off:0.2},name:'Elongated dodecahedra',types:['Elongated dodecahedron'],
  note:'A rhombic dodecahedron stretched: 8 rhombi and 4 hexagons.',
  make:()=>{const B=[[2,0,0],[0,2,0],[1,1,1.8]];return {basis:B,cells:voronoi(B,[{p:[0,0,0]}])};}},
 {id:'gyro',cut:{n:[0,1,0],off:0.02},name:'Gyrobifastigia',types:['Gyrobifastigium'],
  note:'Two triangular prisms joined on a square with a quarter turn. Equilateral triangles and squares only.',
  make:()=>{
    const v=[[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[0,1,R3],[0,-1,R3],[1,0,-R3],[-1,0,-R3]];
    const q=v.map(p=>[-p[1],p[0],p[2]]);
    return {basis:[[2,0,0],[0,2,0],[1,1,2*R3]],cells:[cell(v,[0,0,0],0,0),cell(q,[1,0,R3],0,1)]};
  }},
 {id:'disphenoid',
  // One type per pair of axes the two long edges run along; stretched unequally, they stop looking alike.
  typeOf:c=>{
    const ax=new Set();
    c.v.forEach((a,i)=>c.v.slice(i+1).forEach(b=>{const d=sub(a,b),n=[0,1,2].filter(k=>Math.abs(d[k])>1e-9);if(n.length===1)ax.add(n[0]);}));
    return {'01':0,'02':1,'12':2}[[...ax].sort().join('')];
  },cut:{n:[1,0,0],off:0.02},name:'Disphenoid tetrahedra',types:['Long edges along X and Y','Long edges along X and Z','Long edges along Y and Z'],
  note:'A tetrahedron that fills space by itself (the regular one cannot). At 100% all four faces are the same isosceles triangle. Cells are coloured by the two axes their long edges follow: while those two axes have the same proportion, that colour stays a true disphenoid. The diagonal slider keeps every cell one shape instead.',
  make:()=>{
    const cells=[],seen=new Set(),mod=x=>((x%2)+2)%2;
    for(let ax=0;ax<3;ax++){
      const o=[0,1,2].filter(i=>i!==ax);
      const P=(t,u,w)=>{const p=[0,0,0];p[ax]=t;p[o[0]]=u;p[o[1]]=w;return p;};
      for(const base of [[0,0,0],[1,1,1]]){
        const ring=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,w])=>add(base,P(1,u,w)));
        for(let i=0;i<4;i++){
          const v=[base,add(base,P(2,0,0)),ring[i],ring[(i+1)%4]];
          const c=mul(v.reduce(add,[0,0,0]),.25), key=c.map(x=>mod(x).toFixed(3)).join();
          if(seen.has(key))continue;seen.add(key);
          cells.push(cell(v.map(p=>sub(p,c)),c,0,cells.length%4));
        }
      }
    }
    return {basis:[[2,0,0],[0,2,0],[0,0,2]],cells};
  }},
 {id:'split',cut:{n:[0,0,1],off:.02},name:'24 disphenoids in a rhombic dodecahedron',types:['Disphenoid (one half of a rhombus)','Disphenoid (other half)'],
  note:'Join the centre of a rhombic dodecahedron to its 12 faces, then cut each flat pyramid along the short diagonal of its rhombus. At 100% proportions, the 24 pieces are all the same disphenoid. Drag Build up to assemble one, or Block size to add more dodecahedra.',
  make:()=>{
    const cells=[];
    // One rhombic face for each pair of axes (i, j) and pair of signs.
    for(const [i,j] of [[0,1],[1,2],[2,0]])for(const si of signs)for(const sj of signs){
      const k=3-i-j, P=(a,b,c)=>{const p=[0,0,0];p[i]=a*si;p[j]=b*sj;p[k]=c;return p;};
      [P(2,0,0),P(0,2,0)].forEach((apex,half)=>{
        const v=[[0,0,0],apex,P(1,1,1),P(1,1,-1)], c=mul(v.reduce(add,[0,0,0]),.25);
        cells.push({...cell(v.map(p=>sub(p,c)),c,half,cells.length%24>>1&3),home:[0,0,0]});
      });
    }
    const shell=[...axisPts(2)];for(const x of signs)for(const y of signs)for(const z of signs)shell.push([x,y,z]);
    return {basis:[[2,2,0],[2,0,2],[0,2,2]],cells,shell};
  }},
 {id:'halves',levels:true,cut:{n:[1,0,0],off:.1},name:'Halved rhombic dodecahedra',types:['Upper half','Lower half'],
  note:'Each rhombic dodecahedron cut across the middle into two mirror-image halves. The square cuts line up into flat levels that run through the whole block. Drag Slice open to take the block down level by level.',
  make:()=>{
    const half=s=>{
      const v=[[2,0,0],[-2,0,0],[0,2,0],[0,-2,0],[0,0,2*s]];
      for(const x of signs)for(const y of signs)v.push([x,y,s]);
      const c=mul(v.reduce(add,[0,0,0]),1/v.length);
      return {...cell(v.map(p=>sub(p,c)),c,s>0?0:1),home:[0,0,0]};
    };
    return {basis:[[2,2,0],[2,0,2],[0,2,2]],cells:[half(1),half(-1)]};
  }},
 {id:'eighths',levels:true,cut:{n:[0,0,1],off:.3},name:'Rhombic dodecahedra in 8 pieces',types:['Eighth','Eighth (second colour)'],
  note:'Each rhombic dodecahedron cut on all three axes. The 8 pieces are the same shape, coloured alternately: a double pyramid with 6 triangle faces, worth 3 of the disphenoids. All the cuts line up into flat planes in three directions.',
  make:()=>{
    const cells=[];
    for(const x of signs)for(const y of signs)for(const z of signs){
      const v=[[0,0,0],[2*x,0,0],[0,2*y,0],[0,0,2*z],[x,y,z]], c=mul(v.reduce(add,[0,0,0]),.2);
      cells.push({...cell(v.map(p=>sub(p,c)),c,x*y*z>0?0:1),home:[0,0,0]});
    }
    const shell=[...axisPts(2)];for(const x of signs)for(const y of signs)for(const z of signs)shell.push([x,y,z]);
    return {basis:[[2,2,0],[2,0,2],[0,2,2]],cells,shell};
  }},
 {id:'smyth',surface:true,cut:{n:[0,0,1],off:.22},name:'Minimal surfaces in the disphenoid',types:['Disphenoid'],
  note:'Steven Finch, "Schwarz P and Schwarz D as free-boundary minimal disks in a tetragonal disphenoid". Three soap-film sheets fit inside your disphenoid, each meeting the walls at right angles and halving its volume. Mirror the tetrahedron through its faces (Block size) and sheet A grows into the Schwarz P surface, B and C into Schwarz D.',
  make:()=>{
    const raw=TILINGS.find(t=>t.id==='disphenoid').make();
    const mod=p=>p.map(x=>(((x%2)+2)%2).toFixed(3)).join();
    const at=[-1,0,-.5], i=raw.cells.findIndex(c=>mod(c.at)===mod(at));
    const first={...raw.cells.splice(i,1)[0],at};
    return {basis:raw.basis,cells:[first,...raw.cells]};
  }},
 {id:'weaire',cut:{n:[0,0,1],off:0.02},name:'Weaire-Phelan foam',types:['Dodecahedron','Tetrakaidecahedron'],
  note:'Two equal-volume shapes that beat Kelvin\'s foam on surface area. Shown with flat faces; the true foam\'s faces curve slightly.',
  make:weairePhelan},
];

// Build a tiling, scaled so the average cell volume is 1.
function build(id){
  const t=TILINGS.find(t=>t.id===id), raw=t.make();
  if(t.typeOf)raw.cells=raw.cells.map(c=>({...c,type:t.typeOf(c)}));
  const [a,b,c]=raw.basis;
  const period=Math.abs(dot(a,cross(b,c)));
  const s=Math.cbrt((raw.count||raw.cells.length)/period);
  const cells=raw.cells.map(k=>{
    // `keep` leaves a piece centred where its octahedron is, so overlapping pieces stay together.
    const mid=k.keep?[0,0,0]:mul(k.v.reduce(add,[0,0,0]),1/k.v.length);
    const v=k.v.map(p=>mul(sub(p,mid),s));
    const at=mul(add(k.at,mid),s); // vertices are relative to `at`
    return {...k,v,at,...(k.home?{home:mul(k.home,s)}:{}),...(k.faces?solid(v,k.faces):hull(v))};
  });
  const shell=raw.shell&&raw.shell.map(v=>mul(v,s));
  return {...t,scale:s,...(raw.edge?{edge:raw.edge*s}:{}),shell:shell&&{v:shell,...hull(shell)},basis:raw.basis.map(v=>mul(v,s)),cells,period:raw.cells.length};
}

// All cells whose centre lies within radius R of the middle, nearest first.
function patch(T,R){
  const [a,b,c]=T.basis, det=dot(a,cross(b,c));
  const inv=[cross(b,c),cross(c,a),cross(a,b)].map(v=>mul(v,1/det));
  // Pieces of a larger solid (home) are chosen and ordered one whole solid at a time.
  const mid=T.cells[0].home||T.cells[0].at, reach=inv.map(v=>Math.ceil((R+4)*Math.hypot(...v)));
  const out=[];
  for(let i=-reach[0];i<=reach[0];i++)for(let j=-reach[1];j<=reach[1];j++)for(let k=-reach[2];k<=reach[2];k++){
    const t=add(add(mul(a,i),mul(b,j)),mul(c,k));
    for(const q of T.cells){
      const p=sub(add(q.at,t),mid), g=q.home&&sub(add(q.home,t),mid), r=Math.hypot(...(g||p));
      if(T.levels?Math.hypot(g[0],g[1])<=R&&Math.abs(g[2])<=R*.8:r<=R)out.push({q,p,g,r});
    }
  }
  const around=(x,y)=>x.r-y.r||x.p[2]-y.p[2]||Math.atan2(x.p[1],x.p[0])-Math.atan2(y.p[1],y.p[0]);
  const whole=(x,y)=>x.r-y.r||x.g[2]-y.g[2]||x.g[1]-y.g[1]||x.g[0]-y.g[0];
  const floors=(x,y)=>x.p[2]-y.p[2]||Math.hypot(x.g[0],x.g[1])-Math.hypot(y.g[0],y.g[1])||Math.atan2(x.g[1],x.g[0])-Math.atan2(y.g[1],y.g[0]);
  return out.sort(T.levels?floors:T.cells[0].home?whole:around);
}
// Stretch a whole tiling: s.x, s.y, s.z scale each axis; s.d stretches along the (1,1,1) diagonal,
// keeping volumes. A linear map of a space-filling tiling still fills space face to face, so every
// setting is a valid tiling. `undo` gives the reverse map.
function stretcher(T,s,undo){
  const {x=1,y=1,z=1,d=1}=s, k=Math.cbrt(1/d);
  const along=(p,f,k)=>{const t=(p[0]+p[1]+p[2])/3*(f-1);return [(p[0]+t)*k,(p[1]+t)*k,(p[2]+t)*k];};
  return undo?p=>along([p[0]/x,p[1]/y,p[2]/z],1/d,1/k)
    :p=>{const q=along(p,d,k);return [q[0]*x,q[1]*y,q[2]*z];};
}
function stretch(T,s){
  const M=stretcher(T,s);
  const sv=T.shell&&T.shell.v.map(M);
  return {...T,shell:sv&&{v:sv,...hull(sv)},basis:T.basis.map(M),cells:T.cells.map(c=>{const v=c.v.map(M);return {...c,v,at:M(c.at),...(c.home?{home:M(c.home)}:{}),...(c.concave?solid(v,c.faces):hull(v))};})};
}

// Flat cross-section: polygons where the plane n.x = off cuts the tiling, in plane coordinates.
function section(T,n,off,half,cells){
  n=norm(n);
  const u=norm(cross(Math.abs(n[2])<.9?[0,0,1]:[0,1,0],n)), w=cross(n,u), out=[];
  for(const c of cells||patch(T,Math.hypot(off,half*1.42)+2)){
    const d=c.q.v.map(v=>dot(n,add(v,c.p))-off);
    if(d.every(x=>x>-1e-6)||d.every(x=>x<1e-6))continue;
    if(c.q.concave){
      for(const pts of loops(c,d,u,w,n))out.push({pts,type:c.q.type,shade:c.q.shade});
      continue;
    }
    const pts=[];
    const put=p=>{const q=[dot(u,p),dot(w,p)];if(!pts.some(o=>Math.hypot(o[0]-q[0],o[1]-q[1])<1e-5))pts.push(q);};
    for(const f of c.q.faces)f.forEach((a,i)=>{
      const b=f[(i+1)%f.length], A=add(c.q.v[a],c.p), B=add(c.q.v[b],c.p);
      if(Math.abs(d[a])<1e-6)put(A);
      else if(d[a]*d[b]<0&&Math.abs(d[b])>=1e-6)put(add(A,mul(sub(B,A),d[a]/(d[a]-d[b]))));
    });
    if(pts.length<3)continue;
    const m=pts.reduce((s,p)=>[s[0]+p[0]/pts.length,s[1]+p[1]/pts.length],[0,0]);
    pts.sort((a,b)=>Math.atan2(a[1]-m[1],a[0]-m[0])-Math.atan2(b[1]-m[1],b[0]-m[0]));
    out.push({pts,type:c.q.type,shade:c.q.shade});
  }
  return out;
}
function loops(c,d,u,w,n){
  const segs=[],flat=p=>[dot(u,p),dot(w,p)];
  c.q.faces.forEach((f,fi)=>{
    const dir=cross(n,c.q.planes[fi].slice(0,3)),xs=[];
    f.forEach((a,i)=>{const b=f[(i+1)%f.length];
      if((d[a]>0)!==(d[b]>0))xs.push(add(add(c.q.v[a],mul(sub(c.q.v[b],c.q.v[a]),d[a]/(d[a]-d[b]))),c.p));});
    xs.sort((p,q)=>dot(p,dir)-dot(q,dir));
    for(let i=0;i+1<xs.length;i+=2)segs.push([flat(xs[i]),flat(xs[i+1])]);
  });
  const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-5, out=[];
  while(segs.length){
    const [a,b]=segs.pop(), loop=[a,b];
    for(;;){
      const end=loop[loop.length-1], i=segs.findIndex(s=>near(s[0],end)||near(s[1],end));
      if(i<0)break;
      const [p,q]=segs.splice(i,1)[0];loop.push(near(p,end)?q:p);
      if(near(loop[loop.length-1],loop[0])){loop.pop();break;}
    }
    if(loop.length>2)out.push(loop);
  }
  return out;
}
// Numbers for one cell: corners, edges, faces, and each kind of face with its angles.
// Lengths are divided by `unit`. Faces that are congruent (mirror images too) share a key.
const len=(a,b)=>Math.hypot(...sub(a,b)), deg=r=>r*180/Math.PI, clamp=x=>Math.max(-1,Math.min(1,x));
const same=(a,b,tol)=>Math.abs(a-b)<tol;
function faceName(sides,angles){
  const n=sides.length, eq=(a,b)=>same(a,b,2e-3), deq=(a,b)=>same(a,b,.15);
  const allS=sides.every(s=>eq(s,sides[0])), allA=angles.every(a=>deq(a,angles[0]));
  if(n===3){
    if(allS)return 'Equilateral triangle';
    const iso=sides.some((s,i)=>eq(s,sides[(i+1)%3])), right=angles.some(a=>deq(a,90));
    return (right?'Right ':'')+(iso?(right?'isosceles ':'Isosceles '):(right?'':'Scalene '))+'triangle';
  }
  if(n===4){
    if(allS)return allA?'Square':'Rhombus';
    if(allA)return 'Rectangle';
    if(eq(sides[0],sides[2])&&eq(sides[1],sides[3]))return 'Parallelogram';
    if([0,1].some(i=>eq(sides[i],sides[i+1])&&eq(sides[i+2],sides[(i+3)%4])))return 'Kite';
    if([0,1].some(i=>deq(angles[i],angles[i+1])&&deq(angles[i+2],angles[(i+3)%4])))return 'Isosceles trapezoid';
    return 'Quadrilateral';
  }
  const word={5:'pentagon',6:'hexagon',8:'octagon'}[n]||n+'-gon';
  return (allS&&allA?'Regular ':allS?'Equal-sided ':'Irregular ')+word;
}
function describe(k,unit){
  const faces=new Map(), keys=[], dihedral=new Map(), edges=new Map();
  k.faces.forEach((f,fi)=>{
    const P=f.map(i=>k.v[i]), n=P.length;
    const sides=P.map((p,i)=>len(p,P[(i+1)%n])/unit);
    const angles=P.map((p,i)=>{const a=sub(P[(i+n-1)%n],p),b=sub(P[(i+1)%n],p);const x=deg(Math.acos(clamp(dot(a,b)/Math.hypot(...a)/Math.hypot(...b))));return dot(cross(b,a),k.planes[fi])<-1e-9?360-x:x;});
    // The smallest way of reading (angle, next side) round the face, in either direction.
    const read=(i,d)=>[...Array(n).keys()].map(j=>{const c=((i+d*j)%n+n)%n;return angles[c].toFixed(0)+':'+sides[d>0?c:(c+n-1)%n].toFixed(2);}).join();
    const key=[...Array(n).keys()].flatMap(i=>[read(i,1),read(i,-1)]).sort()[0];
    keys.push(key);
    let e=faces.get(key);
    if(!e){
      let area=[0,0,0];for(let i=1;i+1<n;i++)area=add(area,cross(sub(P[i],P[0]),sub(P[i+1],P[0])));
      const u=norm(sub(P[1],P[0])), w=cross(k.planes[fi].slice(0,3),u);
      e={key,name:faceName(sides,angles),n,count:0,sides,angles,area:Math.hypot(...area)/2/unit/unit,flat:P.map(p=>[dot(sub(p,P[0]),u)/unit,dot(sub(p,P[0]),w)/unit])};
      faces.set(key,e);
    }
    e.count++;
    f.forEach((a,i)=>{const b=f[(i+1)%n], id=Math.min(a,b)+'-'+Math.max(a,b);(edges.get(id)||edges.set(id,[]).get(id)).push(fi);});
  });
  for(const [a,b] of edges.values()){
    let x=180-deg(Math.acos(clamp(dot(k.planes[a],k.planes[b]))));
    // An edge is reflex when the next face rises to the outer side of this one.
    if(k.faces[b].some(i=>dot(k.planes[a],k.v[i])>k.planes[a][3]+1e-7))x=360-x;
    const d=x.toFixed(1);
    dihedral.set(d,(dihedral.get(d)||0)+1);
  }
  return {V:k.v.length,E:edges.size,F:k.faces.length,keys,
    faces:[...faces.values()].sort((a,b)=>a.n-b.n||b.count-a.count),
    dihedrals:[...dihedral].map(([d,count])=>({deg:+d,count})).sort((a,b)=>a.deg-b.deg)};
}
const shortestEdge=T=>Math.min(...T.cells.flatMap(k=>k.faces.flatMap(f=>f.map((a,i)=>len(k.v[a],k.v[f[(i+1)%f.length]])))));
// Which corner of the paper's tetrahedron a lattice point is. Mirroring through a face keeps this label,
// so a sheet carried by labels into a neighbouring cell is the mirror image of the one next door.
function label(d){
  const mod=x=>((x%2)+2)%2;
  if(d.every(x=>mod(x)===0))return mod((d[0]+d[1]+d[2])/2);
  return 2+mod((d[0]+1+d[1]-1+d[2]+1)/2);
}
// Carry points given in barycentric coordinates into the tetrahedron with corners v.
// labels[i] says which of the paper's corners v[i] is.
function carry(bary,labels,v){
  const q=[0,1,2,3].map(k=>v[labels.indexOf(k)]);
  return bary.map(l=>[0,1,2].map(i=>l[0]*q[0][i]+l[1]*q[1][i]+l[2]*q[2][i]+l[3]*q[3][i]));
}
root.Geom={contains,hits,solid,label,carry,TILINGS,build,patch,hull,section,stretch,stretcher,describe,shortestEdge};
if(typeof module!=='undefined')module.exports=root.Geom;
})(typeof window!=='undefined'?window:globalThis);
