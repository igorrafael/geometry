// The three minimal disks of S. Finch, "Schwarz P and Schwarz D as free-boundary minimal disks in a
// tetragonal disphenoid" (arXiv:2610.22013), from the Weierstrass formula of the P/D family.
// Tetrahedron as in the paper: v1=(1,0,1/2), v2=(-1,0,1/2), v3=(0,1,-1/2), v4=(0,-1,-1/2).
(function (root) {
const V=[[1,0,.5],[-1,0,.5],[0,1,-.5],[0,-1,-.5]];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
// Integral of (1-w^2, i(1+w^2), 2w) / sqrt(w^8 + 14w^4 + 1) from a to b, in a straight line.
function integral(a,b,steps){
  const out=[[0,0],[0,0],[0,0]], d=[b[0]-a[0],b[1]-a[1]];
  // The square root starts from one fixed value at `a` and is followed continuously from there.
  const root=w=>{
    const w2=mul(w,w), w4=mul(w2,w2), w8=mul(w4,w4), q=[w8[0]+14*w4[0]+1, w8[1]+14*w4[1]];
    const m=Math.hypot(...q), ph=Math.atan2(q[1],q[0])/2;
    return [Math.sqrt(m)*Math.cos(ph),Math.sqrt(m)*Math.sin(ph)];
  };
  let last=root(a);
  for(let i=0;i<steps;i++){
    // t = 1-(1-s)^2 tames the square-root singularity at a corner.
    const s=(i+.5)/steps, t=1-(1-s)*(1-s), dt=2*(1-s)/steps;
    const w=[a[0]+d[0]*t,a[1]+d[1]*t], w2=mul(w,w);
    let r=root(w);
    if(r[0]*last[0]+r[1]*last[1]<0)r=[-r[0],-r[1]];
    last=r;
    const m=r[0]*r[0]+r[1]*r[1], inv=[r[0]/m,-r[1]/m], step=mul(mul(inv,d),[dt,0]);
    const f=[[1-w2[0],-w2[1]], [-w2[1],1+w2[0]], [2*w[0],2*w[1]]];
    f.forEach((g,k)=>{const x=mul(g,step);out[k][0]+=x[0];out[k][1]+=x[1];});
  }
  return out;
}
const stereo=n=>{const l=Math.hypot(...n);return [n[0]/l/(1+n[2]/l), n[1]/l/(1+n[2]/l)];};
// Gauss image of each disk: A is a face of the cube, B a face of the rhombic dodecahedron.
const GAUSS={
  A:{corners:[[1,1,1],[-1,1,1],[-1,-1,1],[1,-1,1]],turn:0},
  B:{corners:[[2,0,0],[1,1,1],[0,2,0],[1,1,-1]],turn:Math.PI/2},
};
// Point (a,b) of the unit square, from the flat quadrilateral of Gauss directions.
const bilinear=(c,a,b)=>[0,1,2].map(k=>(1-a)*(1-b)*c[0][k]+a*(1-b)*c[1][k]+a*b*c[2][k]+(1-a)*b*c[3][k]);
function raw(kind,a,b,turn){
  const g=GAUSS[kind], wc=stereo(bilinear(g.corners,.5,.5)), w=stereo(bilinear(g.corners,a,b));
  const F=integral(wc,w,80), c=Math.cos(turn), s=Math.sin(turn);
  const X=F.map(z=>c*z[0]-s*z[1]);
  return [X[0],X[1],-X[2]];
}
function disk(kind,n){
  const mirror=kind==='C', base=mirror?'B':kind, g=GAUSS[base];
  // Scale so that the corners fall on the midpoints of the edges, a distance from the centre known from the paper.
  const want=base==='A'?Math.hypot(.5,.5):null;
  const cs=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>raw(base,a,b,g.turn));
  const far=Math.max(...cs.map(p=>Math.hypot(...p))), target=base==='A'?Math.hypot(.5,.5,0):Math.max(Math.hypot(0,0,.5),Math.hypot(.5,.5,0));
  const scale=target/far;
  const pts=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    // Points crowd towards the edges, where the surface bends fastest.
    const u=(1-Math.cos(Math.PI*i/n))/2*.5+i/n*.5, v=(1-Math.cos(Math.PI*j/n))/2*.5+j/n*.5;
    let p=raw(base,u,v,g.turn).map(x=>x*scale);
    // B's boundary arcs fall in the faces once x and y are swapped; C is B's mirror image.
    if(base==='B')p=[p[1],p[0],p[2]];
    if(mirror)p=[p[0],-p[1],p[2]];
    pts.push(p);
  }
  const tris=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+2,d=a+n+1;tris.push([a,b,c],[a,c,d]);}
  return {pts,tris,corners:[0,n,(n+1)*(n+1)-1,n*(n+1)]};
}
// Barycentric coordinates in the tetrahedron, so a disk can be carried into any copy of it.
function bary(p){
  const x=p[0], y=p[1], z=p[2];
  // v1,v2 sit at z=+1/2 along x; v3,v4 at z=-1/2 along y.
  const top=.5+z, bottom=.5-z;
  return [(top+x)/2,(top-x)/2,(bottom+y)/2,(bottom-y)/2];
}
function area(d){
  let A=0;
  for(const [a,b,c] of d.tris){
    const u=[0,1,2].map(k=>d.pts[b][k]-d.pts[a][k]), v=[0,1,2].map(k=>d.pts[c][k]-d.pts[a][k]);
    A+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
  }
  return A;
}
root.Surf={V,disk,bary,area};
if(typeof module!=='undefined')module.exports=root.Surf;
})(typeof window!=='undefined'?window:globalThis);
