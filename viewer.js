(function(){
const $=id=>document.getElementById(id), canvas=$('c');
const gl=canvas.getContext('webgl',{antialias:true,preserveDrawingBuffer:true});
if(!gl){$('err').style.display='block';return;}
const VS=`attribute vec3 p,c,n,col;uniform mat3 R;uniform float ex,scale,aspect,edge;varying vec3 vc;
void main(){vec3 q=R*(c*(1.0+ex)+p);vec3 nn=R*n;
 float light=0.42+0.5*max(dot(nn,normalize(vec3(-0.4,0.6,0.7))),0.0)+0.12*max(nn.z,0.0);
 vc=col*mix(light,1.0,edge);
 float w=1.0-q.z*scale*0.18; vec2 xy=q.xy*scale;
 if(aspect>1.0)xy.x/=aspect;else xy.y*=aspect;
 gl_Position=vec4(xy,(-q.z*scale*0.45-edge*0.0015)*w,w);}`;
const FS=`precision mediump float;varying vec3 vc;void main(){gl_FragColor=vec4(vc,1.0);}`;
const prog=gl.createProgram();
for(const [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(s);gl.attachShader(prog,s);}
gl.linkProgram(prog);gl.useProgram(prog);
const loc={};for(const a of ['p','c','n','col']){loc[a]=gl.getAttribLocation(prog,a);gl.enableVertexAttribArray(loc[a]);}
for(const u of ['R','ex','scale','aspect','edge'])loc[u]=gl.getUniformLocation(prog,u);
const triBuf=gl.createBuffer(), lineBuf=gl.createBuffer();
let nTri=0,nLine=0;

const PALETTE=[['#3b82d6','#5a9ae0','#2c6ab8','#74abe8'],['#f0a030','#f4b857','#d68715','#f7c87c']];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

let base,T,all=[],shown=[],modes=[],removed=new Set(),sliceDir=[0,0,1],yaw,pitch,zoom=1,spinning=false,timer=null;
let R; // view rotation, row-major
const rot=(ax,a)=>{const c=Math.cos(a),s=Math.sin(a);return ax==='x'?[1,0,0,0,c,-s,0,s,c]:ax==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1];};
const mm=(a,b)=>[0,1,2,3,4,5,6,7,8].map(i=>{const r=i/3|0,k=i%3;return a[r*3]*b[k]+a[r*3+1]*b[3+k]+a[r*3+2]*b[6+k];});
function resetView(){R=mm(rot('x',0.45),mm(rot('y',-0.6),rot('x',-Math.PI/2)));zoom=1;draw();}

const val=id=>+$(id).value;
// The slider is logarithmic, so squashing and stretching get equal room.
const ratio=()=>Math.pow(3,val('stretch'));
function labels(){
  const set=(id,t)=>$(id).parentNode.querySelector('output').textContent=t;
  set('stretch',Math.round(ratio()*100)+'%');
  set('explode',Math.round(val('explode')*100)+'%');
  set('size',all.length+' cells');
  set('count',Math.min(all.length,Math.ceil(val('count')/100*all.length))+' of '+all.length);
  set('slice',val('slice')?Math.round(val('slice')*100)+'%':'off');
}

function rebuild(){
  const n=Math.ceil(val('count')/100*all.length);
  let ext=0;for(const c of all)ext=Math.max(ext,dot(c.p,sliceDir));
  const cut=val('slice')?ext-val('slice')*(2*ext+0.01):Infinity;
  const tri=[],line=[];shown=[];
  const dark=[0.08,0.09,0.11];
  all.slice(0,n).forEach((c,i)=>{
    const k=c.q,mode=modes[k.type];
    if(mode==='hide'||removed.has(c)||dot(c.p,sliceDir)>cut)return;
    const col=rgb(PALETTE[k.type][k.shade%4]);
    if(mode==='solid'){
      shown.push(c);
      k.faces.forEach((f,fi)=>{const nn=k.planes[fi];
        for(let j=1;j+1<f.length;j++)for(const v of [f[0],f[j],f[j+1]])tri.push(...k.v[v],...c.p,nn[0],nn[1],nn[2],...col);});
    }
    const lc=mode==='solid'?dark:col;
    for(const f of k.faces)for(let j=0;j<f.length;j++){
      const a=f[j],b=f[(j+1)%f.length];
      if(a<b)for(const v of [a,b])line.push(...k.v[v],...c.p,0,0,1,...lc);
    }
  });
  for(const [buf,data] of [[triBuf,tri],[lineBuf,line]]){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);}
  nTri=tri.length/12;nLine=line.length/12;
  labels();draw();
}

// Zoom so the whole block fits, however far it is pulled apart.
const baseScale=()=>zoom*0.82/((val('size')+0.3)*(1+val('explode'))*Math.max(Math.pow(ratio(),2/3),Math.pow(ratio(),-1/3))+0.55);
function bind(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);['p','c','n','col'].forEach((a,i)=>gl.vertexAttribPointer(loc[a],3,gl.FLOAT,false,48,i*12));}
let queued=false;
function draw(){if(queued)return;queued=true;requestAnimationFrame(render);}
function render(){
  queued=false;
  const d=Math.min(devicePixelRatio||1,2),w=canvas.clientWidth*d|0,h=canvas.clientHeight*d|0;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  gl.uniformMatrix3fv(loc.R,false,[R[0],R[3],R[6],R[1],R[4],R[7],R[2],R[5],R[8]]);
  gl.uniform1f(loc.ex,val('explode'));gl.uniform1f(loc.scale,baseScale());gl.uniform1f(loc.aspect,w/h);
  if(nTri){bind(triBuf);gl.uniform1f(loc.edge,0);gl.drawArrays(gl.TRIANGLES,0,nTri);}
  if(nLine){bind(lineBuf);gl.uniform1f(loc.edge,1);gl.drawArrays(gl.LINES,0,nLine);}
}

// The solid cell under a screen point: cast a ray and clip it by each cell's face planes.
function pick(px,py){
  const r=canvas.getBoundingClientRect(),asp=r.width/r.height;
  let x=(px-r.left)/r.width*2-1,y=1-(py-r.top)/r.height*2;
  if(asp>1)x*=asp;else y/=asp;
  const s=baseScale(),inv=v=>[R[0]*v[0]+R[3]*v[1]+R[6]*v[2],R[1]*v[0]+R[4]*v[1]+R[7]*v[2],R[2]*v[0]+R[5]*v[1]+R[8]*v[2]];
  const at=z=>{const w=1-z*s*0.18;return inv([x*w/s,y*w/s,z]);};
  const o=at(0),a=at(1),dir=[a[0]-o[0],a[1]-o[1],a[2]-o[2]];
  let best=null,bt=-Infinity;const ex=1+val('explode');
  for(const c of shown){
    const q=[o[0]-c.p[0]*ex,o[1]-c.p[1]*ex,o[2]-c.p[2]*ex];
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

// Cells are chosen at normal proportions, so the same ones stay while the slider moves.
function fill(){all=Geom.patch(base,val('size')).map(c=>({k:base.cells.indexOf(c.q),p0:c.p}));reshape();}
function reshape(){
  const s=ratio(),M=Geom.stretcher(base,s);T=Geom.stretch(base,s);
  for(const c of all){c.q=T.cells[c.k];c.p=M(c.p0);}
  rebuild();
}
function choose(id,mode=0){
  stop();base=T=Geom.build(id,mode);removed.clear();if($('name').textContent!==T.name)$('stretch').value=0;
  const modes2=Geom.TILINGS.find(t=>t.id===id).modes;
  $('modebox').hidden=!modes2;
  if(modes2){$('mode').replaceChildren(...modes2.map((m,i)=>new Option(m.label,i)));$('mode').value=mode;$('mode').onchange=e=>choose(id,+e.target.value);}modes=T.types.map(()=>'solid');$('note').textContent=T.note;$('name').textContent=T.name;
  for(const b of $('tiling').children)b.setAttribute('aria-pressed',b.dataset.id===id);
  $('types').replaceChildren(...T.types.map((name,i)=>{
    const k=T.cells.find(c=>c.type===i),sides={};k.faces.forEach(f=>sides[f.length]=(sides[f.length]||0)+1);
    const word={3:'triangle',4:'four-sided',5:'pentagon',6:'hexagon'};
    const desc=Object.entries(sides).map(([s,n])=>`${n} ${word[s]}${n>1&&s!=4?'s':''}`).join(', ');
    const el=document.createElement('div');el.className='type';
    el.innerHTML=`<i style="background:${PALETTE[i][0]}"></i><div>${name}<small>${desc}</small></div><select aria-label="${name} display"><option value="solid">Solid</option><option value="edges">Edges</option><option value="hide">Hidden</option></select>`;
    el.querySelector('select').onchange=e=>{modes[i]=e.target.value;rebuild();};
    return el;
  }));
  fill();save();
}
function stop(){if(timer){clearInterval(timer);timer=null;$('play').textContent='Play build';}}
function save(){try{localStorage.setItem('tiling',T.id);}catch(e){}}

// The selector: one button per tiling, drawn from a real slice through it.
function picture(id){
  const t=Geom.build(id),H=1.8;
  const polys=Geom.section(t,t.cut.n,t.cut.off,H).map(q=>`<polygon points="${q.pts.map(p=>p[0].toFixed(3)+','+p[1].toFixed(3)).join(' ')}" fill="${PALETTE[q.type][q.shade%4]}"/>`).join('');
  return `<svg viewBox="${-H} ${-H} ${2*H} ${2*H}" aria-hidden="true" stroke="#14161c" stroke-width="0.05" stroke-linejoin="round">${polys}</svg>`;
}
for(const t of Geom.TILINGS){
  const el=document.createElement('button');el.type='button';el.dataset.id=t.id;
  el.innerHTML=picture(t.id)+`<span>${t.name}</span>`;
  el.onclick=()=>{history.replaceState(null,'','#'+t.id);choose(t.id);};
  $('tiling').appendChild(el);
}
$('stretch').oninput=reshape;
$('explode').oninput=()=>{labels();draw();};
$('size').oninput=()=>{removed.clear();fill();};
$('count').oninput=()=>{stop();rebuild();};
// The cut plane is fixed when the slider leaves zero, so the block can then be turned to look into it.
let lastSlice=0;
$('slice').oninput=()=>{if(!lastSlice)sliceDir=[R[6],R[7],R[8]];lastSlice=val('slice');rebuild();};
$('play').onclick=()=>{
  if(timer)return stop();
  const total=all.length;let n=1;$('play').textContent='Pause';
  timer=setInterval(()=>{n+=Math.max(1,total/150);$('count').value=Math.min(100,n/total*100);rebuild();if(n>=total)stop();},80);
  $('count').value=1;rebuild();
};
function spin(){if(!spinning)return;R=mm(rot('y',0.006),R);draw();requestAnimationFrame(spin);}
$('spin').onclick=()=>{spinning=!spinning;$('spin').setAttribute('aria-pressed',spinning);$('spin').textContent=spinning?'Stop spin':'Spin';spin();};
$('restore').onclick=()=>{removed.clear();rebuild();};
$('reset').onclick=()=>{sliceDir=[0,0,1];$('slice').value=0;lastSlice=0;$('explode').value=0.12;$('stretch').value=0;resetView();reshape();};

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
