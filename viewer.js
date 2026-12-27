(function(){
const $=id=>document.getElementById(id), canvas=$('c');
const gl=canvas.getContext('webgl',{antialias:true,preserveDrawingBuffer:true});
if(!gl){$('err').style.display='block';return;}
const VS=`attribute vec3 p,c,g,n,col;uniform mat3 R;uniform float ex,scale,aspect,persp;uniform mediump float edge;
varying vec3 vc,vn,vo,vm,vq;
void main(){vec3 q=R*(c*(1.0+ex)-g*ex*0.5+p);vec3 nn=R*n;vo=n;
 if(nn.z<0.0){nn=-nn;vo=-vo;}
 vc=col;vn=nn;vm=p+c;vq=q*scale;
 float w=1.0-q.z*scale*persp; vec2 xy=q.xy*scale;
 if(aspect>1.0)xy.x/=aspect;else xy.y*=aspect;
 gl_Position=vec4(xy,(-q.z*scale*0.45-edge*0.0015)*w,w);}`;
// The shaders offered for each shape. The number is the branch below; see-through ones are drawn last.
const SHADERS={
  'Lighting':[['solid','Solid',0],['flat','Flat colour',1],['matte','Matte',2],['glossy','Glossy',3],['metal','Metal',4],['chrome','Chrome',5],['clay','Clay',6]],
  'Drawing':[['toon','Toon',7],['gooch','Warm and cool',8],['hatch','Hatching',9],['halftone','Halftone',10],['blueprint','Blueprint',11]],
  'See-through':[['glass','Glass',12],['xray','X-ray',13],['hologram','Hologram',14],['screen','Screen door',15]],
  'Patterns':[['checker','Checker',16],['stripes','Stripes',17],['contour','Contour lines',18],['marble','Marble',19],['wood','Wood',20]],
  'Colour by':[['normals','Face direction',21],['depth','Distance',22],['height','Height',23],['iridescent','Iridescent',24]],
};
const STYLE={};for(const list of Object.values(SHADERS))for(const [v,,i] of list)STYLE[v]=i;
const SEE_THROUGH=new Set([STYLE.glass,STYLE.xray,STYLE.hologram]);
const FS=`precision mediump float;uniform float edge;uniform float style;varying vec3 vc,vn,vo,vm,vq;
float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 float a=mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y);
 float b=mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y);
 return mix(a,b,f.z);}
void main(){
 if(edge>0.5){gl_FragColor=vec4(vc,1.0);return;}
 vec3 N=normalize(vn),L=normalize(vec3(-0.4,0.6,0.7)),V=normalize(vec3(-vq.xy*0.6,1.0));
 float dif=max(dot(N,L),0.0),light=0.42+0.5*dif+0.12*max(N.z,0.0);
 float spec=max(dot(N,normalize(L+V)),0.0),rim=1.0-abs(dot(N,V));
 vec3 base=vc,c=base*light; float a=1.0; vec2 px=gl_FragCoord.xy;
 int s=int(style+0.5);
 if(s==1)c=base;
 else if(s==2)c=base*(0.6+0.4*(dot(N,L)*0.5+0.5));
 else if(s==3)c=base*light*0.9+vec3(0.75)*pow(spec,24.0);
 else if(s==4)c=base*(0.2+0.55*dif)+mix(base,vec3(1.0),0.5)*pow(spec,8.0)*0.8;
 else if(s==5){vec3 r=reflect(-V,N);
  vec3 sky=mix(vec3(0.95,0.97,1.0),vec3(0.3,0.5,0.85),clamp(r.y*1.3,0.0,1.0));
  vec3 ground=mix(vec3(0.12,0.1,0.09),vec3(0.6,0.52,0.42),clamp(-r.y*1.6,0.0,1.0));
  c=mix(ground,sky,smoothstep(-0.05,0.1,r.y))*mix(vec3(1.0),base,0.3)+pow(spec,60.0);}
 else if(s==6)c=mix(vec3(0.78,0.45,0.32),base,0.12)*(0.5+0.55*dif)*(0.92+0.16*noise(vm*40.0));
 else if(s==7)c=base*(dif>0.7?1.12:dif>0.3?0.82:0.52)+(spec>0.97?0.25:0.0);
 else if(s==8){float t=dot(N,L)*0.5+0.5;c=mix(vec3(0.1,0.15,0.5)+0.35*base,vec3(0.6,0.5,0.1)+0.55*base,t);}
 else if(s==9){float d=1.0-light,ink=0.0;
  if(d>0.05)ink=max(ink,step(mod(px.x+px.y,9.0),1.4));
  if(d>0.22)ink=max(ink,step(mod(px.x-px.y,9.0),1.4));
  if(d>0.4)ink=max(ink,step(mod(px.y,5.0),1.4));
  c=mix(mix(vec3(0.97,0.95,0.9),base,0.3),vec3(0.12,0.11,0.14),ink);}
 else if(s==10){vec2 g=mod(mat2(0.707,-0.707,0.707,0.707)*px,9.0)-4.5;
  c=mix(vec3(0.98,0.96,0.92),base*0.75,step(length(g),1.3+5.0*(1.0-light)));}
 else if(s==11){vec3 f=abs(fract(vm*4.0+0.37)-0.5);vec3 flatn=abs(normalize(vo));
  float line=0.0;
  if(flatn.x<0.9)line=max(line,step(0.45,f.x));
  if(flatn.y<0.9)line=max(line,step(0.45,f.y));
  if(flatn.z<0.9)line=max(line,step(0.45,f.z));
  c=mix(vec3(0.07,0.24,0.52)*(0.7+0.45*light),vec3(0.8,0.9,1.0),line*0.8);}
 else if(s==12){a=0.28+0.3*pow(rim,2.0);c=base*light+pow(spec,30.0);}
 else if(s==13){a=0.1+0.6*pow(rim,1.5);c=mix(base,vec3(0.2,0.5,0.9),0.5);}
 else if(s==14){float scan=step(0.45,fract(px.y/6.0));a=(0.18+0.35*rim)*(0.5+scan);
  c=mix(vec3(0.0,0.75,0.9),base,0.25);}
 else if(s==15){if(mod(floor(px.x/2.0)+floor(px.y/2.0),2.0)<0.5)discard;}
 else if(s==16){vec3 i=floor(vm*4.0+0.137);c*=mod(i.x+i.y+i.z,2.0)<0.5?1.15:0.55;}
 else if(s==17)c=mix(c,vec3(0.97),step(0.5,fract(dot(vm,vec3(2.1,2.9,3.7))+0.13))*0.75);
 else if(s==18){float t=fract(vm.z*8.0+0.21);c=mix(c,vec3(0.08),step(t,0.1));}
 else if(s==19){float t=noise(vm*3.0)+0.5*noise(vm*7.0)+0.25*noise(vm*15.0);
  float vein=pow(1.0-abs(sin(dot(vm,vec3(3.0,2.0,4.0))+t*5.0)),5.0);
  c=mix(mix(vec3(0.93),base,0.2),base*0.4,vein)*(0.55+0.5*light);}
 else if(s==20){float r=length(vm.xy-vec2(0.31,-0.47))+0.18*noise(vm*2.5)+0.03*noise(vm*14.0);
  float ring=pow(fract(r*9.0),3.0);
  c=mix(vec3(0.76,0.55,0.32),vec3(0.42,0.24,0.11),ring)*mix(vec3(1.0),base,0.15)*(0.5+0.6*light);}
 else if(s==21)c=(normalize(vo)*0.5+0.5)*(0.65+0.4*light);
 else if(s==22)c=base*0.15+vec3(clamp(0.45+vq.z*0.6,0.05,0.9));
 else if(s==23){float t=clamp(0.5+vm.z*0.3,0.0,1.0);
  c=(t<0.5?mix(vec3(0.16,0.2,0.65),vec3(0.1,0.7,0.55),t*2.0):mix(vec3(0.1,0.7,0.55),vec3(0.98,0.85,0.2),t*2.0-1.0))*(0.6+0.45*light);}
 else if(s==24){vec3 t=0.5+0.5*cos(6.2832*(vec3(0.0,0.33,0.67)+dot(N,V)*1.6+dot(vm,vec3(0.25,0.15,0.2))));
  c=mix(base,t,0.8)*(0.6+0.45*light)+pow(spec,20.0)*0.5;}
 gl_FragColor=vec4(c*a,a);}`;
const prog=gl.createProgram();
for(const [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(s);gl.attachShader(prog,s);}
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw gl.getProgramInfoLog(prog);gl.useProgram(prog);
const loc={};for(const a of ['p','c','g','n','col']){loc[a]=gl.getAttribLocation(prog,a);gl.enableVertexAttribArray(loc[a]);}
for(const u of ['R','ex','scale','aspect','edge','persp','style'])loc[u]=gl.getUniformLocation(prog,u);
const triBuf=gl.createBuffer(), lineBuf=gl.createBuffer(), axisBuf=gl.createBuffer();
// X red, Y green, Z blue: one line each from the middle of the block.
const AXES=[[[1,0,0],[0.9,0.16,0.16]],[[0,1,0],[0.13,0.66,0.2]],[[0,0,1],[0.14,0.39,0.95]]];
let nTri=0,nLine=0,runs=[]; // runs: which stretch of triangles uses which shader

const PALETTE=[['#3b82d6','#5a9ae0','#2c6ab8','#74abe8'],['#f0a030','#f4b857','#d68715','#f7c87c'],['#2a9d5c','#4db87c','#1f8049','#73c99a'],['#8b5cd6','#a27ce0','#7445c0','#b99bea'],['#d9534f','#e4736f','#c23f3b','#ee9794']];
const ZERO=[0,0,0], SHELL=[0.91,0.2,0.55];
// The three sheets of the paper: computed once, on first use.
const SHEETS={
  A:{colour:['#10957c','#3cc4a8'],name:'A: a piece of Schwarz P',area:0.781700961,flat:1,curv:'−2π/3'},
  B:{colour:['#b8327a','#e566a8'],name:'B: a piece of Schwarz D',area:0.639630786,flat:Math.SQRT1_2,curv:'−π/3'},
  C:{colour:['#7a4fc0','#a883e6'],name:'C: the mirror image of B',area:0.639630786,flat:Math.SQRT1_2,curv:'−π/3'},
};
const disks={};
function disk(k){
  if(!disks[k]){const d=Surf.disk(k,16);disks[k]={...d,bary:d.pts.map(Surf.bary),mesh:Surf.area(d)};}
  return disks[k];
}
// Adds one sheet, carried into cell c, to the triangle and line lists.
function addSheet(c,k,tri,line){
  const d=disk($('sheet').value),mid=base.cells[0].at;
  const labels=k.v.map(v=>Geom.label([0,1,2].map(i=>Math.round((v[i]+c.p[i]+mid[i])/base.scale))));
  const pts=Geom.carry(d.bary,labels,k.v);
  // Neighbours alternate shade, so each copy of the sheet can be told apart.
  const parity=labelsParity(labels,k.v);
  const col=rgb(SHEETS[$('sheet').value].colour[parity]);
  for(const [a,b,e] of d.tris){
    const P=pts[a],Q=pts[b],R2=pts[e];
    const u=[0,1,2].map(i=>Q[i]-P[i]),w=[0,1,2].map(i=>R2[i]-P[i]);
    let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    const l=Math.hypot(...n)||1;n=n.map(x=>x/l);
    for(const p of [P,Q,R2])tri.push(...p,...c.p,...ZERO,...n,...col);
  }
  const m=16,rim=[...Array(m+1).keys()].map(i=>i);
  for(let j=1;j<=m;j++)rim.push(j*(m+1)+m);
  for(let i=m-1;i>=0;i--)rim.push(m*(m+1)+i);
  for(let j=m-1;j>=0;j--)rim.push(j*(m+1));
  for(let i=0;i+1<rim.length;i++)for(const x of [rim[i],rim[i+1]])line.push(...pts[x],...c.p,...ZERO,0,0,1,0.08,0.09,0.11);
  if($('flat').checked){
    const q=d.corners.map(x=>pts[x]);
    for(let i=0;i<4;i++)for(const p of [q[i],q[(i+1)%4]])line.push(...p,...c.p,...ZERO,0,0,1,...SHELL);
  }
}
// Whether the cell is a mirrored copy of the paper's tetrahedron.
function labelsParity(labels,v){
  const q=[0,1,2,3].map(k=>v[labels.indexOf(k)]),e=[1,2,3].map(i=>[0,1,2].map(j=>q[i][j]-q[0][j]));
  const det=dot(e[0],[e[1][1]*e[2][2]-e[1][2]*e[2][1],e[1][2]*e[2][0]-e[1][0]*e[2][2],e[1][0]*e[2][1]-e[1][1]*e[2][0]]);
  const b=Surf.V,f=[1,2,3].map(i=>[0,1,2].map(j=>b[i][j]-b[0][j]));
  const det0=dot(f[0],[f[1][1]*f[2][2]-f[1][2]*f[2][1],f[1][2]*f[2][0]-f[1][0]*f[2][2],f[1][0]*f[2][1]-f[1][1]*f[2][0]]);
  return det*det0>0?0:1;
}
function sheetInfo(){
  if(!base.surface)return;
  const k=$('sheet').value,s=SHEETS[k],d=disk(k);
  $('sheetinfo').innerHTML=`<div class="counts"><div><b>${s.area.toFixed(4)}</b>Area</div><div><b>${s.flat.toFixed(4)}</b>Flat sheet</div><div><b>${((1-s.area/s.flat)*100).toFixed(1)}%</b>Saved</div></div><p class="hint">Total curvature ${s.curv}. Its 4 corners are midpoints of edges. Areas are the paper's, for long edges of length 2; the mesh drawn here measures ${d.mesh.toFixed(4)}.</p>`;
}
const LIT=[0.91,0.2,0.55];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

let floor='',wasSplit=false,unit=1,info=[],lit=null,base,T,all=[],shown=[],modes=[],removed=new Set(),sliceDir=[0,0,1],yaw,pitch,zoom=1,spinning=false,timer=null;
let R; // view rotation, row-major
const MAIN=0.55, PERSP=0.18; // share of the height for the top pane; strength of perspective
const unitRow=a=>a.map(x=>x/Math.hypot(...a));
const VIEWS={top:[1,0,0,0,1,0,0,0,1],front:[1,0,0,0,0,1,0,-1,0],right:[0,1,0,0,0,1,1,0,0],
  diagonal:[...unitRow([-1,1,0]),...unitRow([-1,-1,2]),...unitRow([1,1,1])]}; // seen from +X +Y +Z
const rot=(ax,a)=>{const c=Math.cos(a),s=Math.sin(a);return ax==='x'?[1,0,0,0,c,-s,0,s,c]:ax==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1];};
const mm=(a,b)=>[0,1,2,3,4,5,6,7,8].map(i=>{const r=i/3|0,k=i%3;return a[r*3]*b[k]+a[r*3+1]*b[3+k]+a[r*3+2]*b[6+k];});
function resetView(){R=mm(rot('x',0.45),mm(rot('y',-0.6),rot('x',-Math.PI/2)));zoom=1;draw();}

const val=id=>+$(id).value;
// The sliders are logarithmic, so squashing and stretching get equal room. d is the disphenoid's diagonal.
// Whole dodecahedra are far bigger than single cells, so the block size reaches further for them.
const radius=()=>val('size')*(base&&base.shell?1.7:1);
const AXIS_IDS=['x','y','z','d'];
const ratios=()=>Object.fromEntries(AXIS_IDS.map(k=>[k,Math.pow(3,val('stretch-'+k))]));
// How far the stretched block can reach, compared with the unstretched one.
const spread=()=>{const r=ratios();return Math.max(r.x,r.y,r.z)*Math.max(Math.pow(r.d,2/3),Math.pow(r.d,-1/3));};
const resetStretch=()=>{for(const k of AXIS_IDS)$('stretch-'+k).value=0;};
function labels(){
  const set=(id,t)=>$(id).parentNode.querySelector('output').textContent=t;
  for(const k of AXIS_IDS)set('stretch-'+k,Math.round(ratios()[k]*100)+'%');
  set('explode',Math.round(val('explode')*100)+'%');
  set('size',all.length+' cells');
  set('count',Math.min(all.length,Math.ceil(val('count')/100*all.length))+' of '+all.length);
  set('slice',val('slice')?floor||Math.round(val('slice')*100)+'%':'off');
}

function rebuild(){
  // Tilings with flat levels are always sliced from the top, whichever way they are turned.
  if(base.levels)sliceDir=[0,0,1];
  const n=Math.ceil(val('count')/100*all.length);
  let ext=0;for(const c of all)ext=Math.max(ext,dot(c.p,sliceDir));
  let cut=val('slice')?ext-val('slice')*(2*ext+0.01):Infinity;
  // With flat levels, each step of the slider stops exactly at one of them.
  floor='';
  if(base.levels&&val('slice')){
    const heights=[...new Set(all.map(c=>+c.g[2].toFixed(4)))].sort((a,b)=>a-b);
    const i=Math.round((1-val('slice'))*(heights.length-1));
    cut=heights[i]+1e-3;floor=`floor ${i+1} of ${heights.length}`;
  }
  const tri=[],line=[],styled={};shown=[];
  const dark=[0.08,0.09,0.11];
  all.slice(0,n).forEach((c,i)=>{
    const k=c.q,mode=modes[k.type];
    if(mode==='hide'||removed.has(c)||dot(c.p,sliceDir)>cut)return;
    const col=rgb(PALETTE[k.type][k.shade%4]);
    const filled=mode!=='edges';
    if(filled){
      shown.push(c);
      k.faces.forEach((f,fi)=>{const nn=k.planes[fi];
        const paint=lit&&lit.type===k.type&&info[c.k].keys[fi]===lit.key?LIT:col;
        // A lit face is always drawn plain, so it stands out under any shader.
        const out=styled[paint===LIT?0:STYLE[mode]]||=[];
        for(let j=1;j+1<f.length;j++)for(const v of [f[0],f[j],f[j+1]])out.push(...k.v[v],...c.p,...(c.g||ZERO),nn[0],nn[1],nn[2],...paint);});
    }
    if(base.surface)addSheet(c,k,tri,line);
    const lc=filled?dark:col;
    for(const f of k.faces)for(let j=0;j<f.length;j++){
      const a=f[j],b=f[(j+1)%f.length];
      if(a<b)for(const v of [a,b])line.push(...k.v[v],...c.p,...(c.g||ZERO),0,0,1,...lc);
    }
    // Edges of another grid to point out, in pink.
    for(const e of k.mark||[])for(const v of e)line.push(...k.v[v],...c.p,...(c.g||ZERO),0,0,1,...SHELL);
  });
  if(T.shell&&$('outline').checked){
    const seen=new Set();
    for(const c of all.slice(0,n)){
      if(seen.has(c.g.join())||dot(c.g,sliceDir)>cut-(base.levels?0.01:0))continue;seen.add(c.g.join());
      for(const f of T.shell.faces)for(let j=0;j<f.length;j++){
        const a=f[j],b=f[(j+1)%f.length];
        if(a<b)for(const v of [a,b])line.push(...T.shell.v[v],...c.g,...c.g,0,0,1,...SHELL);
      }
    }
  }
  // The sheets of the minimal surface are already in tri, drawn as Solid.
  runs=[];let first=0;
  const add=(style,count)=>{if(count)runs.push({style,first,count});first+=count;};
  add(0,tri.length/15);
  for(const style in styled){const d=styled[style];add(+style,d.length/15);for(const x of d)tri.push(x);}
  for(const [buf,data] of [[triBuf,tri],[lineBuf,line]]){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);}
  nTri=tri.length/15;nLine=line.length/15;
  labels();draw();
}

// Zoom so the whole block fits, however far it is pulled apart.
const baseScale=()=>zoom*0.82/((radius()+0.3)*(1+val('explode'))*spread()+0.55);
function bind(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);['p','c','g','n','col'].forEach((a,i)=>gl.vertexAttribPointer(loc[a],3,gl.FLOAT,false,60,i*12));}
let queued=false;
function draw(){if(queued)return;queued=true;requestAnimationFrame(render);}
function render(){
  queued=false;
  const d=Math.min(devicePixelRatio||1,2),w=canvas.clientWidth*d|0,h=canvas.clientHeight*d|0;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.uniform1f(loc.ex,val('explode'));
  // Long enough to reach past the block, and the same in every view.
  const reach=0.92*zoom/baseScale(),axes=[];
  for(const [dir,col] of AXES)for(const end of [0,reach])axes.push(...dir.map(x=>x*end),0,0,0,0,0,0,0,0,1,...col);
  gl.bindBuffer(gl.ARRAY_BUFFER,axisBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(axes),gl.DYNAMIC_DRAW);
  // Top pane: the view you control. Below it, four fixed views of the same block.
  const top=Math.round(h*MAIN), qw=w>>1, qh=(h-top)>>1;
  pane(0,h-top,w,top,R,baseScale(),PERSP);
  const fit=baseScale()/zoom;
  pane(0,qh,qw,h-top-qh,VIEWS.top,fit,0);
  pane(qw,qh,w-qw,h-top-qh,VIEWS.right,fit,0);
  pane(0,0,qw,qh,VIEWS.front,fit,0);
  pane(qw,0,w-qw,qh,VIEWS.diagonal,fit,PERSP);
}
// Draws the block into one rectangle of the canvas (origin bottom left), seen through rotation M.
function pane(x,y,w,h,M,scale,persp){
  gl.viewport(x,y,w,h);
  gl.uniformMatrix3fv(loc.R,false,[M[0],M[3],M[6],M[1],M[4],M[7],M[2],M[5],M[8]]);
  gl.uniform1f(loc.scale,scale);gl.uniform1f(loc.aspect,w/h);gl.uniform1f(loc.persp,persp);
  const fill=through=>{
    if(!nTri)return;bind(triBuf);gl.uniform1f(loc.edge,0);
    for(const r of runs)if(SEE_THROUGH.has(r.style)===through){gl.uniform1f(loc.style,r.style);gl.drawArrays(gl.TRIANGLES,r.first,r.count);}
  };
  fill(false);
  if(nLine){bind(lineBuf);gl.uniform1f(loc.edge,1);gl.drawArrays(gl.LINES,0,nLine);}
  // The axes start at the middle of the figure and are hidden by whatever is in front of them.
  bind(axisBuf);gl.uniform1f(loc.edge,1);gl.drawArrays(gl.LINES,0,6);
  // See-through faces go on top of everything solid, without hiding one another.
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  fill(true);
  gl.depthMask(true);gl.disable(gl.BLEND);
}

// The solid cell under a screen point: cast a ray and clip it by each cell's face planes.
function pick(px,py){
  const full=canvas.getBoundingClientRect(),r={left:full.left,top:full.top,width:full.width,height:full.height*MAIN},asp=r.width/r.height;
  let x=(px-r.left)/r.width*2-1,y=1-(py-r.top)/r.height*2;
  if(asp>1)x*=asp;else y/=asp;
  const s=baseScale(),inv=v=>[R[0]*v[0]+R[3]*v[1]+R[6]*v[2],R[1]*v[0]+R[4]*v[1]+R[7]*v[2],R[2]*v[0]+R[5]*v[1]+R[8]*v[2]];
  const at=z=>{const w=1-z*s*PERSP;return inv([x*w/s,y*w/s,z]);};
  const o=at(0),a=at(1),dir=[a[0]-o[0],a[1]-o[1],a[2]-o[2]];
  let best=null,bt=-Infinity;const ex=1+val('explode');
  for(const c of shown){
    const g=c.g||ZERO,q=[0,1,2].map(i=>o[i]-c.p[i]*ex+g[i]*(ex-1)*.5);
    if(c.q.concave){
      const far=Math.max(-Infinity,...Geom.hits(c.q,q.map((x,i)=>x-dir[i]*1e3),dir).map(t=>t-1e3));
      if(far>bt){bt=far;best=c;}
      continue;
    }
    let lo=-Infinity,hi=Infinity;
    for(const p of c.q.planes){
      const den=dot(p,dir),num=p[3]-dot(p,q);
      if(Math.abs(den)<1e-9){if(num<0){lo=1;hi=0;break;}}
      else if(den>0)hi=Math.min(hi,num/den);else lo=Math.max(lo,num/den);
    }
    if(lo<=hi&&hi>bt){bt=hi;best=c;}
  }
  return best;
}

// Which cell and face a highlighted kind of face was, so it stays lit while the shape changes.
function place(l){
  for(let i=0;i<info.length;i++)if(T.cells[i].type===l.type){const f=info[i].keys.indexOf(l.key);if(f>=0)return {cell:i,face:f};}
  return null;
}
const num=x=>+x.toFixed(2)+'', ang=x=>+x.toFixed(1)+'°';
const tally=list=>{const m=new Map();for(const x of list)m.set(x,(m.get(x)||0)+1);return [...m].map(([x,n])=>n>1?`${x} (×${n})`:x).join(', ');};
// A face drawn to shape, with its angle written at each corner.
function drawing(f){
  const xs=f.flat.map(p=>p[0]),ys=f.flat.map(p=>p[1]);
  const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0,s=100/Math.max(w,h);
  const P=f.flat.map(p=>[(p[0]-x0)*s+(100-w*s)/2+4,104-((p[1]-y0)*s+(100-h*s)/2)]);
  const m=P.reduce((a,p)=>[a[0]+p[0]/f.n,a[1]+p[1]/f.n],[0,0]);
  const labels=P.map((p,i)=>`<text x="${(p[0]+(m[0]-p[0])*.3).toFixed(1)}" y="${(p[1]+(m[1]-p[1])*.3+3).toFixed(1)}">${Math.round(f.angles[i])}°</text>`).join('');
  return `<svg viewBox="0 0 108 108" aria-hidden="true"><polygon points="${P.map(p=>p.map(v=>v.toFixed(1)).join()).join(' ')}"/>${labels}</svg>`;
}
// Fills the numbers under each shape's Solid / Edges / Hidden choice.
function stats(){
  T.types.forEach((name,type)=>{
    const box=$('stats'+type);if(!box)return;
    const d=info[T.cells.findIndex(c=>c.type===type)];
    if(base.id==='disphenoid'){
      const k=T.cells.find(c=>c.type===type),len=(a,b)=>Math.hypot(...[0,1,2].map(i=>k.v[a][i]-k.v[b][i]));
      const same=[[0,1,2,3],[0,2,1,3],[0,3,1,2]].every(([a,b,c,e])=>Math.abs(len(a,b)-len(c,e))<1e-6);
      box.querySelector('.type div').textContent=name+(same?' (true disphenoid)':'');
    }
    box.querySelector('.counts').innerHTML=[['Faces',d.F],['Vertices',d.V],['Edges',d.E]].map(([l,n])=>`<div><b>${n}</b>${l}</div>`).join('');
    const k0=T.cells.find(c=>c.type===type), area=d.faces.reduce((s,f)=>s+f.area*f.count,0);
    box.querySelector('.measure').textContent=`Volume ${+(k0.vol/unit**3).toFixed(4)} · surface area ${+area.toFixed(4)}`;
    const faces=box.querySelector('.faces');
    faces.replaceChildren(...d.faces.map(f=>{
      const el=document.createElement('button');el.type='button';el.className='face';
      el.setAttribute('aria-pressed',!!lit&&lit.type===type&&lit.key===f.key);el.dataset.key=f.key;
      el.innerHTML=drawing(f)+`<span><b>${f.count} × ${f.name}</b>Angles ${tally(f.angles.map(ang))}<br>Sides ${tally(f.sides.map(num))}<br>Area ${num(f.area)} · angle sum ${(f.n-2)*180}°</span>`;
      el.onclick=()=>{
        lit=lit&&lit.type===type&&lit.key===f.key?null:{type,key:f.key};
        for(const b of $('types').querySelectorAll('.face'))b.setAttribute('aria-pressed',!!lit&&b.closest('.shape').id==='stats'+lit.type&&b.dataset.key===lit.key);
        rebuild();
      };
      return el;
    }));
    box.querySelector('.dihedral').textContent='Angles between faces: '+d.dihedrals.map(x=>`${ang(x.deg)} at ${x.count} edge${x.count>1?'s':''}`).join(', ');
  });
}
// Cells are chosen at normal proportions, so the same ones stay while the slider moves.
function fill(){all=Geom.patch(base,radius()).map(c=>({k:base.cells.indexOf(c.q),p0:c.p,g0:c.g}));reshape();}
function reshape(){
  const was=lit&&place(lit);const s=ratios(),M=Geom.stretcher(base,s);T=Geom.stretch(base,s);
  for(const c of all){c.q=T.cells[c.k];c.p=M(c.p0);c.g=c.g0&&M(c.g0);}
  info=T.cells.map(k=>Geom.describe(k,unit));
  if(was){const d=info[was.cell];lit={type:lit.type,key:d.keys[was.face]};}
  stats();rebuild();
}
function choose(id){
  stop();base=T=Geom.build(id);removed.clear();resetStretch();$('diagonalbox').hidden=id!=='disphenoid';
  modes=T.types.map(()=>'solid');$('note').textContent=T.note;$('name').textContent=T.name;
  for(const b of $('tiling').querySelectorAll('button')){const on=b.dataset.id===id;b.setAttribute('aria-pressed',on);if(on)b.closest('details').open=true;}
  $('types').replaceChildren(...T.types.map((name,i)=>{
    const wrap=document.createElement('div');wrap.className='shape';wrap.id='stats'+i;
    const el=document.createElement('div');el.className='type';
    el.innerHTML=`<i style="background:${PALETTE[i][0]}"></i><div>${name}</div><select aria-label="${name} display">${Object.entries(SHADERS).map(([group,list])=>`<optgroup label="${group}">${list.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</optgroup>`).join('')}<optgroup label="Outline only"><option value="edges">Edges</option><option value="hide">Hidden</option></optgroup></select>`;
    el.querySelector('select').onchange=e=>{modes[i]=e.target.value;rebuild();};
    wrap.appendChild(el);
    wrap.insertAdjacentHTML('beforeend','<div class="counts"></div><p class="measure"></p><details open><summary>Faces and angles</summary><div class="faces"></div><p class="dihedral hint"></p></details>');
    return wrap;
  }));
  unit=base.edge||Geom.shortestEdge(base);lit=null;
  $('onlybox').hidden=!base.edge||base.types[0]!=='Leftover shape';$('only').checked=false;
  $('unitnote').textContent=base.edge?'Lengths, areas and volumes use the tetrahedron\'s edge at 100% as 1.':'Lengths, areas and volumes are compared with the shortest edge at 100% as 1.';
  $('outlinebox').hidden=!T.shell;
  // The sheets are only minimal at normal proportions.
  $('surfacebox').hidden=!T.surface;$('stretchbox').hidden=$('stretchnote').hidden=!!T.surface;
  if(T.surface){modes=['edges'];$('types').querySelector('select').value='edges';}
  // a new pattern starts unsliced
  $('slice').value=0;lastSlice=0;sliceDir=[0,0,1];
  if(T.shell){$('size').value=0.6;$('explode').value=0.3;}
  else if(T.surface){$('size').value=0.6;$('explode').value=0;}
  else if(T.levels){$('size').value=2.2;$('explode').value=0.06;}
  else if(wasSplit){$('size').value=2.2;$('explode').value=0.12;}
  wasSplit=!!(T.shell||T.levels||T.surface);$('count').value=100;
  if(T.start){
    modes=[...T.start.show];$('types').querySelectorAll('select').forEach((s,i)=>s.value=modes[i]);
    $('size').value=T.start.size;$('explode').value=T.start.explode;wasSplit=true;
  }
  fill();sheetInfo();save();
}
function stop(){if(timer){clearInterval(timer);timer=null;$('play').textContent='Play build';}}
function save(){try{localStorage.setItem('tiling',T.id);}catch(e){}}

// The selector: one button per tiling, drawn from a real slice through it.
function picture(id){
  const t=Geom.build(id),H=1.8;
  const polys=Geom.section(t,t.cut.n,t.cut.off,H).map(q=>`<polygon points="${q.pts.map(p=>p[0].toFixed(3)+','+p[1].toFixed(3)).join(' ')}" fill="${PALETTE[q.type][q.shade%4]}"/>`).join('');
  let curve='';
  if(t.surface){
    const d=disk('A'),mid=t.cells[0].at;
    for(const c of Geom.patch(t,4.5)){
      const labels=c.q.v.map(v=>Geom.label([0,1,2].map(i=>Math.round((v[i]+c.p[i]+mid[i])/t.scale))));
      const pts=Geom.carry(d.bary,labels,c.q.v).map(p=>[p[0]+c.p[0],p[1]+c.p[1],p[2]+c.p[2]-t.cut.off]);
      for(const tr of d.tris){
        const hit=[];
        for(let i=0;i<3;i++){const a=pts[tr[i]],b=pts[tr[(i+1)%3]];if((a[2]<0)!==(b[2]<0)){const f=a[2]/(a[2]-b[2]);hit.push((a[0]+f*(b[0]-a[0])).toFixed(2)+' '+(a[1]+f*(b[1]-a[1])).toFixed(2));}}
        if(hit.length===2)curve+=`M${hit[0]}L${hit[1]}`;
      }
    }
    curve=`<path d="${curve}" fill="none" stroke="#10957c" stroke-width="0.17" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="${-H} ${-H} ${2*H} ${2*H}" aria-hidden="true" stroke="#14161c" stroke-width="0.05" stroke-linejoin="round">${t.surface?polys.replace(/fill="[^"]*"/g,'fill="#dbe7f7"'):polys}${curve}</svg>`;
}
// The tiles are kept in groups that fold away. A tiling missing from this list lands in the last group.
const GROUPS=[
  ['Two shapes together',['tetoct','quarter','cubocta','weaire']],
  ['One shape alone',['truncoct','rhombic','trapezo','elongated','gyro','disphenoid']],
  ['Cut into pieces',['split','halves','eighths','smyth']],
  ['Filled with other shapes',['carved','dented','cornered','pyramids','spokes','offset']],
];
const grouped=new Set(GROUPS.flatMap(g=>g[1]));
GROUPS[GROUPS.length-1][1].push(...Geom.TILINGS.map(t=>t.id).filter(id=>!grouped.has(id)));
for(const [title,ids] of GROUPS){
  const group=document.createElement('details');
  group.innerHTML=`<summary>${title} <span>${ids.length}</span></summary><div class="tiles"></div>`;
  for(const t of ids.map(id=>Geom.TILINGS.find(t=>t.id===id))){
    const el=document.createElement('button');el.type='button';el.dataset.id=t.id;
    el.innerHTML=picture(t.id)+`<span>${t.name}</span>`;
    el.onclick=()=>{history.replaceState(null,'','#'+t.id);choose(t.id);};
    group.lastChild.appendChild(el);
  }
  $('tiling').appendChild(group);
}
for(const k of AXIS_IDS)$('stretch-'+k).oninput=reshape;
// Show one leftover shape by itself, or bring everything back.
$('only').onchange=()=>{
  const only=$('only').checked;
  [...$('types').querySelectorAll('select')].forEach((s,i)=>{if(i){s.value=only?'hide':'solid';modes[i]=s.value;}});
  $('size').value=only?0.6:2.2;fill();
};
$('outline').onchange=rebuild;
$('flat').onchange=rebuild;
$('sheet').onchange=()=>{sheetInfo();rebuild();};
$('explode').oninput=()=>{labels();draw();};
$('size').oninput=()=>{removed.clear();fill();};
$('count').oninput=()=>{stop();rebuild();};
// The cut plane is fixed when the slider leaves zero, so the block can then be turned to look into it.
let lastSlice=0;
$('slice').oninput=()=>{if(!lastSlice)sliceDir=[R[6],R[7],R[8]];lastSlice=val('slice');rebuild();};
$('play').onclick=()=>{
  if(timer)return stop();
  const total=all.length;let n=1;const wait=total<=48?220:80;$('play').textContent='Pause';
  timer=setInterval(()=>{n+=Math.max(1,total/150);$('count').value=Math.min(100,n/total*100);rebuild();if(n>=total)stop();},wait);
  $('count').value=1;rebuild();
};
function spin(){if(!spinning)return;R=mm(rot('y',0.006),R);draw();requestAnimationFrame(spin);}
$('spin').onclick=()=>{spinning=!spinning;$('spin').setAttribute('aria-pressed',spinning);$('spin').textContent=spinning?'Stop spin':'Spin';spin();};
$('restore').onclick=()=>{removed.clear();rebuild();};
$('reset').onclick=()=>{sliceDir=[0,0,1];$('slice').value=0;lastSlice=0;$('explode').value=0.12;resetStretch();resetView();reshape();};

const pts=new Map();let moved=0,pinch=0;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1)moved=0;else moved=99;pinch=0;};
canvas.onpointermove=e=>{
  const old=pts.get(e.pointerId);if(!old)return;
  const now=[e.clientX,e.clientY];pts.set(e.pointerId,now);
  if(pts.size===1){const dx=now[0]-old[0],dy=now[1]-old[1];moved+=Math.abs(dx)+Math.abs(dy);R=mm(rot('x',dy*0.008),mm(rot('y',dx*0.008),R));}
  else{const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom=Math.min(8,Math.max(0.3,zoom*d/pinch));pinch=d;}
  draw();
};
canvas.onpointerup=e=>{if(pts.size===1&&moved<5){const c=pick(e.clientX,e.clientY);if(c){removed.add(c);rebuild();}}pts.delete(e.pointerId);};
canvas.onpointercancel=e=>pts.delete(e.pointerId);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.min(8,Math.max(0.3,zoom*Math.exp(-e.deltaY*0.001)));draw();},{passive:false});
new ResizeObserver(draw).observe(canvas);

const known=id=>Geom.TILINGS.some(t=>t.id===id);
let start=location.hash.slice(1);
if(!known(start))try{start=localStorage.getItem('tiling');}catch(e){}
if(!known(start))start='tetoct';
resetView();choose(start);
addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(known(id))choose(id);});
})();
