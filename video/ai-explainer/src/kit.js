import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js';
import {GPT,CLAUDE} from './logos.js';
import {hash,inOut,clamp,back,outExpo} from './util.js';
export const NOISE=`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float wn(vec2 p){uvec2 q=uvec2(p);uint n=q.x*1597334677u^q.y*3812015801u;n=(n^(n>>15))*2654435769u;n^=n>>13;return float(n&0xffffu)/65535.;}
float fbm(vec3 p){return ns(p)*.55+ns(p*2.1+7.)*.28+ns(p*4.3+3.)*.17;}`;
const C=h=>new T.Color(h);
export const cMint=C('#19e8ae'),cCyan=C('#2ab4ff'),cCoral=C('#ff6a33'),cAmber=C('#ffb25e');
const add={blending:T.AdditiveBlending,transparent:true,depthWrite:false};

// ---------- extruded 3D brand marks; they always turn towards the camera with a gentle swing
export const view={cam:null};
function logoMesh(path,half,face,side){
  const p=new SVGLoader().parse('<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>').paths[0],subs=p.subPaths.map(q=>q.getPoints(14)).map(pts=>({pts,a:Math.abs(T.ShapeUtils.area(pts))})).sort((a,b)=>b.a-a.a);
  const sh=new T.Shape(subs[0].pts);sh.holes=subs.slice(1).map(q=>new T.Path(q.pts));
  const g=new T.ExtrudeGeometry(sh,{depth:3.1,bevelEnabled:true,bevelThickness:.32,bevelSize:.13,bevelOffset:-.1,bevelSegments:4,curveSegments:14});
  g.translate(-12,-12,-1.55);const k=half/12;g.rotateX(Math.PI);g.scale(k,k,k);
  const m=new T.Mesh(g,[face,side]);m.frustumCulled=false;return m;
}
const swing=(m,t,ry)=>{m.quaternion.copy(view.cam.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(.1*Math.sin(t*.9),ry,.05*Math.sin(t*.7))))};
const shift=(m,off)=>m.position.set(off,0,0).applyQuaternion(view.cam.quaternion);
// ---------- the conversational assistant
export function makeOrb(r=1){
  const g=new T.Group();
  const m=new T.ShaderMaterial({transparent:true,uniforms:{t:{value:0},e:{value:1},a:{value:1},cA:{value:cMint.clone()},cB:{value:cCyan.clone()},mixW:{value:0}},
  vertexShader:NOISE+`uniform float t,e;varying vec3 vN,vP,vV;
   float d(vec3 n){return (ns(n*1.25+vec3(0,t*.55,t*.3))-.5)*.2*(.7+.4*e)+sin(n.y*5.+n.x*2.+t*3.)*.012*e;}
   void main(){vec3 n=normalize(position);vec3 u=normalize(cross(n,vec3(.31,.9,.2))),v=cross(n,u);float ep=.03;
    vec3 p=n*(1.+d(n)),pu=normalize(n+u*ep),pv=normalize(n+v*ep);pu*=1.+d(pu);pv*=1.+d(pv);
    vec3 nn=normalize(cross(pu-p,pv-p));if(dot(nn,n)<0.)nn=-nn;vec4 w=modelMatrix*vec4(p*length(position),1.);vP=n;vN=normalize(mat3(modelMatrix)*nn);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:NOISE+`uniform float t,e,a,mixW;uniform vec3 cA,cB;varying vec3 vN,vP,vV;
   void main(){vec3 n=normalize(vN),v=normalize(vV);float f=1.-max(dot(n,v),0.);vec3 q=vP*2.2-v*.7*(1.-f);
    vec3 w=vec3(ns(q*.7+t*.35),ns(q*.7+9.-t*.28),ns(q*.7+4.+t*.2));float s=ns(q*.55+w*2.3+t*.15);
    float vein=pow(1.-abs(fract(s*3.)*2.-1.),9.)*.55;float s2=ns(q*.5-w*1.9-t*.15);float vb=pow(1.-abs(fract(s2*2.5)*2.-1.),7.)*.6;vec3 col=mix(cB*.10,cA*.16,s);col+=(mix(cA,vec3(1),.25)*vein*1.0+cB*vb*.8)*(.35+.5*min(e,2.))*(1.-f*.6);col+=mix(cA,vec3(1.),.5)*pow(1.-f,9.)*.5*min(e,2.);
    vec3 r=reflect(-v,n);float strip=smoothstep(.80,.97,sin(r.y*5.+r.x*2.))*smoothstep(-.2,.5,r.y);float top=smoothstep(.93,.985,dot(r,normalize(vec3(-.5,.75,.45))));
    col+=vec3(.85,1.,.97)*(strip*.13+top*.8);col+=mix(cB,cA,.5+.5*n.y)*pow(f,3.)*(1.2+.7*min(e,2.2));
    col+=vec3(1.)*pow(f,7.)*.45;gl_FragColor=vec4(col,a*mixW*mix(1.,.05+.9*pow(f,1.7)+vein*.22,mixW));}`});
  const s=new T.Mesh(new T.IcosahedronGeometry(1,40),m);s.scale.setScalar(r);g.add(s);
  const face=new T.MeshStandardMaterial({color:'#8fa5a0',metalness:.35,roughness:.3,envMapIntensity:.75,emissive:'#d8fff4',emissiveIntensity:.3}),side=new T.MeshStandardMaterial({color:'#0f8f74',metalness:.8,roughness:.25,envMapIntensity:1.6,emissive:cMint,emissiveIntensity:.5});
  const logo=logoMesh(GPT,r*1.12,face,side);g.add(logo);g.off=0;g.ls=1;
  const rings=[];for(let i=0;i<3;i++){const rm=new T.ShaderMaterial({...add,uniforms:{t:{value:0},c:{value:(i%2?cCyan:cMint).clone()},a:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 u;uniform float t,a;uniform vec3 c;void main(){float k=fract(u.x-t);float g=pow(k,6.);gl_FragColor=vec4(c*(.35+g*5.)*a,1.);}'});
    const q=new T.Mesh(new T.TorusGeometry(r*(1.5+i*.2),r*.011,8,180),rm);g.add(q);rings.push(q);}
  const halo=glow(cMint,r*5.2);g.add(halo);
  const sats=[];for(let i=0;i<7;i++){const q=new T.Mesh(new T.SphereGeometry(r*(.045+.03*hash(i)),16,12),new T.MeshBasicMaterial({color:(i%2?cCyan:cMint).clone().multiplyScalar(2.4)}));g.add(q);sats.push(q)}
  g.up2=(t,e=1,a=1)=>{s.visible=m.uniforms.mixW.value>.01;face.emissiveIntensity=.3+.06*Math.min(e,2.5);side.emissiveIntensity=.35+.45*Math.min(e,2.5);logo.scale.setScalar(g.ls*(1+.035*Math.sin(t*2.4)));swing(logo,t,.5*Math.sin(t*1.05));shift(logo,g.off);m.uniforms.t.value=t;m.uniforms.e.value=e;m.uniforms.a.value=a;rings.forEach((q,i)=>{q.rotation.set(1.2+i*.5+Math.sin(t*.5+i)*.35,t*(.5+.2*i)*(i%2?-1:1),i);q.material.uniforms.t.value=t*(.5+.17*i);q.material.uniforms.a.value=a*(.7+.5*e)});
    sats.forEach((q,i)=>{const w=t*(.8+hash(i)*.9)+i*2.1,R=r*(1.6+.35*hash(i+4)),b=hash(i+9)*3;q.position.set(Math.cos(w)*R,Math.sin(w)*R*Math.sin(b),Math.sin(w)*R*Math.cos(b));q.visible=a>.05});halo.material.opacity=(.10+.10*Math.min(e,2.5))*a};
  g.mat=m;return g;
}
let glowTex;export function glow(col,s){ if(!glowTex){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.18,'rgba(255,255,255,.4)');g.addColorStop(.5,'rgba(255,255,255,.09)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,256,256);glowTex=new T.CanvasTexture(c)}
  const q=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:col,...add,opacity:.4}));q.scale.setScalar(s);return q}

// ---------- block lattice that keeps rebuilding itself: the coding agent
let edgeTex;
export function makeCore(size=1){
  if(!edgeTex){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,256,256);x.strokeStyle='#fff';x.lineWidth=7;x.shadowColor='#fff';x.shadowBlur=8;x.strokeRect(24,24,208,208);x.shadowBlur=0;x.fillStyle='rgba(255,255,255,.4)';x.fillRect(112,112,32,32);edgeTex=new T.CanvasTexture(c);edgeTex.anisotropy=8}
  const g=new T.Group(),mat=new T.MeshStandardMaterial({color:'#4a3a36',metalness:.95,roughness:.2,emissive:cCoral,emissiveMap:edgeTex,emissiveIntensity:1.6,envMapIntensity:1.7});
  const s=size*.56,im=new T.InstancedMesh(new RoundedBoxGeometry(s,s,s,3,s*.1),mat,27);im.frustumCulled=false;g.add(im);
  const face=new T.MeshStandardMaterial({color:'#8a3c28',metalness:.35,roughness:.32,envMapIntensity:.7,emissive:'#cc5a3a',emissiveIntensity:.5}),side=new T.MeshStandardMaterial({color:'#8a3a1c',metalness:.8,roughness:.25,envMapIntensity:1.6,emissive:cCoral,emissiveIntensity:.5});
  const heart=logoMesh(CLAUDE,size*1.3,face,side);g.add(heart);g.off=0;g.ls=1;const halo=glow(cCoral,size*5.4);g.add(halo);
  const frames=[];for(let i=0;i<2;i++){const R=size*(1.6+.22*i),q=new T.Mesh(new T.TorusGeometry(R*1.06,size*.012,8,160),new T.MeshBasicMaterial({color:(i?cAmber:cCoral).clone().multiplyScalar(1.7),...add}));g.add(q);frames.push(q)}
  const moves=[...Array(140)].map((_,i)=>[Math.floor(hash(i+.5)*3),Math.floor(hash(i+50.5)*3)-1,hash(i+90)>.5?1:-1]);
  const M=new T.Matrix4(),Q=new T.Quaternion(),S=new T.Vector3(),ax=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
  g.up2=(t,{asm=1,spread=1,e=1,spin=1}={})=>{
    const P=[],R=[];for(let i=0;i<27;i++){P.push(new T.Vector3(i%3-1,Math.floor(i/3)%3-1,Math.floor(i/9)-1));R.push(new T.Quaternion())}
    const u=t/.62,n=Math.floor(u);for(let k=0;k<=n&&k<140;k++){const[a,l,d]=moves[k],an=d*Math.PI/2*(k==n?inOut((u-n)*1.35):1);Q.setFromAxisAngle(ax[a],an);for(let i=0;i<27;i++)if(Math.round(P[i].getComponent(a))==l){P[i].applyQuaternion(Q);R[i].premultiply(Q);if(k<n)P[i].round()}}
    for(let i=0;i<27;i++){const k=back(asm*2.1-hash(i+3)*1.1),far=1+(1-k)*7;P[i].multiplyScalar(size*.6*spread*far);if(k<.999){P[i].x+=(hash(i)-.5)*(1-k)*5;P[i].y+=(hash(i+30)-.5)*(1-k)*7}S.setScalar(clamp(k*1.2,.0001,1)*clamp((1-asm)*3.2,.0001,1));M.compose(P[i],R[i],S);im.setMatrixAt(i,M)}
    im.instanceMatrix.needsUpdate=true;mat.emissiveIntensity=(.7+.75*Math.min(e,2.4));const hv=clamp(asm*2-1);im.visible=asm<.98;face.emissiveIntensity=.5+.07*Math.min(e,2.5);side.emissiveIntensity=.3+.4*Math.min(e,2.5);heart.visible=hv>0;heart.scale.setScalar(Math.max(.001,back(hv)*g.ls*(1+.035*Math.sin(t*2.4+1)+.35*Math.max(0,spread-1.2))));swing(heart,t,.5*Math.sin(t*1.05+.6)+(1-outExpo(hv))*7);shift(heart,g.off);halo.material.opacity=(.09+.10*Math.min(e,2.5))*hv;
    im.rotation.set(.5+Math.sin(t*.4)*.2,t*.45*spin,.12);frames.forEach((q,i)=>{q.rotation.set(t*.5*(i?-1:1)+i,t*.7*(i?1:-1),.785);q.visible=asm>.6;q.scale.setScalar(outExpo(asm*2-1.2))})};
  return g;
}

// ---------- holographic / screen panel fed by a canvas drawn at time t
const panels=[];
export function makePanel(w,h,draw,{px=360,glass=true,tint='#9fd8ff'}={}){
  const cv=document.createElement('canvas');cv.width=Math.round(w*px);cv.height=Math.round(h*px);const cx=cv.getContext('2d'),tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;tx.minFilter=T.LinearMipmapLinearFilter;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{map:{value:tx},k:{value:1},a:{value:1},sh:{value:0},b:{value:1.15},t:{value:0},tint:{value:C(tint)}},
   vertexShader:'varying vec2 u;varying vec3 vN,vV;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:NOISE+`uniform sampler2D map;uniform float k,a,sh,b,t;uniform vec3 tint;varying vec2 u;varying vec3 vN,vV;
    void main(){vec4 c=texture2D(map,u);vec2 cell=floor(u*vec2(26.,34.));float n=h31(vec3(cell,3.))*.35+(1.-u.y)*.65;float vis=smoothstep(n-.02,n+.02,k*1.1);if(vis<.01||c.a<.005)discard;
     float edge=smoothstep(.1,.0,abs(k*1.1-n))*step(k,.995);vec3 r=reflect(-normalize(vV),normalize(vN));float gl=smoothstep(.06,.0,abs(fract((u.x*.7+u.y*.45)-r.x*.9-t*.06)-.5)-.05);
     vec3 col=c.rgb*b*(1.+.05*sin(u.y*900.))+tint*(edge*1.3+gl*.022+sh);float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),3.);col+=tint*fr*.4;gl_FragColor=vec4(col,c.a*vis*a);}`});
  const g=new T.Group(),mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);g.add(mesh);
  if(glass){const b=new T.Mesh(new RoundedBoxGeometry(w*.985,h*.985,.05,2,.024),new T.MeshStandardMaterial({color:'#0a1320',metalness:.9,roughness:.62,transparent:true,opacity:.55,envMapIntensity:1.4,depthWrite:false}));b.position.z=-.035;g.add(b);g.back=b;mesh.renderOrder=1}
  g.set=(t,k=1,a=1)=>{g.visible=k>0&&a>0;m.uniforms.k.value=k;m.uniforms.a.value=a;m.uniforms.t.value=t;if(g.back)g.back.material.opacity=.55*clamp(k*2-1)*a;g.time=t;g.dirty=true};
  g.mesh=mesh;g.paint=()=>{if(g.dirty){draw(cx,Math.max(0,g.time),cv.width,cv.height);tx.needsUpdate=true;g.dirty=false}};g.mat=m;panels.push(g);return g;
}
export function paintVisible(){for(const p of panels){let q=p,v=true;while(q){if(!q.visible){v=false;break}q=q.parent}if(v)p.paint()}}

// ---------- energy beam along a bezier, with travelling pulses
const beamGeo=new T.CylinderGeometry(1,1,1,7,72,true);
export function makeBeam(col,{r=.02,amp=0,flow=1,n=3,base=.35}={}){
  const m=new T.ShaderMaterial({...add,uniforms:{A:{value:new T.Vector3},B:{value:new T.Vector3},K:{value:new T.Vector3},r:{value:r},amp:{value:amp},t:{value:0},flow:{value:flow},n:{value:n},base:{value:base},k:{value:1},a:{value:1},c:{value:C(col)}},
   vertexShader:NOISE+`uniform vec3 A,B,K;uniform float r,amp,t;varying float s;vec3 bz(float x){return mix(mix(A,K,x),mix(K,B,x),x);}
    void main(){s=position.y+.5;vec3 p=bz(s),d=normalize(bz(s+.01)-bz(s-.01)+1e-5);vec3 n=normalize(cross(d,vec3(.123,.2,.97))),b=cross(d,n);
     float w=sin(3.1416*s);float tt=floor(t*24.);vec2 j=(vec2(ns(vec3(s*9.,tt*1.7,1.)),ns(vec3(s*9.,tt*1.7,8.)))-.5)*2.+(vec2(ns(vec3(s*26.,tt,3.)),ns(vec3(s*26.,tt,5.)))-.5)*.7;p+=(n*j.x+b*j.y)*amp*w;
     p+=(n*position.x+b*position.z)*r;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   fragmentShader:'uniform vec3 c;uniform float t,flow,n,base,k,a;varying float s;void main(){if(s>k)discard;float p=pow(fract(s*n-t*flow),8.);float h=smoothstep(.06,.0,k-s)*step(k,.999);gl_FragColor=vec4((c*(base+p*4.)+vec3(1.)*(p*.8+h*3.))*a,1.);}'});
  const q=new T.Mesh(beamGeo,m);q.frustumCulled=false;const u=m.uniforms;q.set=(A,B,t,{k=1,a=1,bend}={})=>{q.visible=a>0&&k>0;u.A.value.copy(A);u.B.value.copy(B);u.K.value.copy(A).add(B).multiplyScalar(.5);if(bend)u.K.value.add(bend);u.t.value=t;u.k.value=k;u.a.value=a};q.u=u;return q;
}

// ---------- GPU particles; body fills vec3 p, float sz, vec3 c, float al from seed s (vec4) and t
export function makePoints(n,body,uni={},seed=1){
  const g=new T.BufferGeometry(),a=new Float32Array(n*4);for(let i=0;i<n*4;i++){a[i]=hash(i*1.37+seed*17.3)}g.setAttribute('s',new T.BufferAttribute(a,4));g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
  const u={t:{value:0},px:{value:1920},al:{value:1}};for(const k in uni)u[k]={value:uni[k]};const decl=Object.entries(uni).map(([k,v])=>`uniform ${typeof v=='number'?'float':'vec3'} ${k};`).join('');
  const m=new T.ShaderMaterial({...add,uniforms:u,vertexShader:NOISE+`attribute vec4 s;uniform float t,px,al;${decl}varying vec4 vc;varying float bl;
   const vec3 MI=vec3(.1,.91,.68),CY=vec3(.16,.7,1.),CO=vec3(1.,.41,.2),AM=vec3(1.,.7,.36);
   void main(){vec3 p=vec3(0),c=vec3(1);float sz=.03,o=1.;${body} vec4 v=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float ps=sz*px*1.3/max(.1,-v.z);float cap=min(ps,70.);bl=smoothstep(10.,60.,cap);gl_PointSize=max(cap,1.6);o*=min(1.,ps/1.6)*smoothstep(.8,4.,-v.z);vc=vec4(c,o*al);}`,
   fragmentShader:'varying vec4 vc;varying float bl;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float g=mix(pow(1.-d,1.6)*1.7,smoothstep(1.,.8,d)*.10,bl);gl_FragColor=vec4(vc.rgb*g*vc.a,1.);}'});
  const p=new T.Points(g,m);p.frustumCulled=false;p.u=u;return p;
}
// ---------- glossy reflective floor with a light grid and shockwaves
export function makeFloor(){
  const f=new Reflector(new T.PlaneGeometry(90,90),{textureWidth:540,textureHeight:960,clipBias:.003,multisample:0,shader:{name:'floor',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},t:{value:0},cL:{value:cMint.clone()},cR:{value:cCoral.clone()},w1:{value:new T.Vector4(0,0,-1,0)},w2:{value:new T.Vector4(0,0,-1,0)},op:{value:1}},
   vertexShader:'uniform mat4 textureMatrix;varying vec4 q;varying vec3 w;void main(){q=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:NOISE+`uniform sampler2D tDiffuse;uniform float t,op;uniform vec3 cL,cR;uniform vec4 w1,w2;varying vec4 q;varying vec3 w;
    void main(){vec2 u=q.xy/q.w;vec3 r=vec3(0);float j=(wn(gl_FragCoord.xy)-.5),j2=wn(gl_FragCoord.xy+511.)-.5;float d=length(w-cameraPosition);
     for(int i=0;i<7;i++){float k=float(i)-3.+j;r+=min(texture2D(tDiffuse,u+vec2((fract(k*.37+j2)-.5)*.007,k*.0032)).rgb,vec3(4.));}r/=7.;
     float fr=pow(1.-abs(normalize(cameraPosition-w).y),2.);vec2 g=abs(fract(w.xz/1.4)-.5),fw=fwidth(w.xz/1.4);float ln=max(smoothstep(.5-fw.x*1.6-.008,.5,g.x),smoothstep(.5-fw.y*1.6-.008,.5,g.y));
     vec3 c=mix(cL,cR,smoothstep(-3.,3.,w.x));float R=length(w.xz);float fade=exp(-R*.13);vec3 col=r*(.22+.6*fr)+c*ln*(.1+.35*smoothstep(.75,1.,sin(R*.9-t*4.)))*fade;
     float a=length(w.xz-w1.xy)-w1.z;col+=cL*exp(-a*a*14.)*w1.w;a=length(w.xz-w2.xy)-w2.z;col+=cR*exp(-a*a*14.)*w2.w;
     gl_FragColor=vec4(col,op*exp(-R*R*.0035));}`}});
  f.rotation.x=-Math.PI/2;f.material.transparent=true;f.material.depthWrite=false;f.renderOrder=-5;return f;
}
export function makeSky(){const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:{value:0},cL:{value:cMint.clone()},cR:{value:cCoral.clone()},b:{value:1}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:NOISE+`varying vec3 d;uniform float t,b;uniform vec3 cL,cR;void main(){vec3 n=normalize(d);float s=fbm(n*3.+vec3(t*.04,0,t*.02));float s2=fbm(n*5.+s*2.+3.);vec3 c=mix(cL,cR,smoothstep(-.35,.35,n.x+(s-.5)*.3));float hz=exp(-abs(n.y+.05)*3.2);
   vec3 col=vec3(.004,.007,.016)+c*(pow(s*s2*2.1,2.6)*.13+hz*.022)*b+vec3(.05,.07,.18)*s2*.06;col+=(wn(gl_FragCoord.xy)-.5)*.003;gl_FragColor=vec4(col,1.);}`});const q=new T.Mesh(new T.SphereGeometry(120,32,24),m);q.frustumCulled=false;q.renderOrder=-10;return q}
export function envMap(renderer){const s=new T.Scene();const b=(c,i,x,y,z,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:C(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  s.background=C('#03050a');b('#bfe9ff',9,0,9,3,7,2);b('#20ffc0',7,-9,1,2,2,9);b('#ff7a3c',8,9,1,2,2,9);b('#ffffff',5,-3,3,9,.6,7);b('#7aa0ff',3,4,-3,-9,9,1);b('#ffffff',4,5,5,7,3,.5);
  const p=new T.PMREMGenerator(renderer);const e=p.fromScene(s,.02).texture;return e}
export {RoundedBoxGeometry};
