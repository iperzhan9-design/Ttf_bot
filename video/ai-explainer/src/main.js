import * as T from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import * as U from './ui.js';import {clamp,lerp,ss,lin,outExpo,inOut,back,hash,pulse,track} from './util.js';
import * as K from './kit.js';import {soundtrack} from './audio.js';
export const DUR=50;const W=1080,H=1920,V=(x,y,z)=>new T.Vector3(x,y,z);
const R=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});R.setPixelRatio(1);R.setSize(W,H,false);R.toneMapping=T.NoToneMapping;document.getElementById('stage').append(R.domElement);
const S=new T.Scene();S.environment=K.envMap(R);const cam=new T.PerspectiveCamera(42,W/H,.05,300);
const sky=K.makeSky(),floor=K.makeFloor();S.add(sky,floor);
const key=new T.PointLight('#22ffc0',60,0,1.7),warm=new T.PointLight('#ff7038',60,0,1.7),top=new T.DirectionalLight('#cfe4ff',.8);top.position.set(1,6,4);S.add(key,warm,top);
const dust=K.makePoints(1500,`p=(s.xyz-.5)*vec3(17.,15.,24.);p.y+=sin(t*.3+s.w*20.)*.6;p.x+=sin(t*.23+s.w*40.)*.7;p.z=mod(p.z+t*.5+12.,24.)-12.;c=mix(mix(MI,CY,s.y),mix(CO,AM,s.y),smoothstep(-1.5,1.5,p.x));sz=.012+.03*pow(s.w,6.);o=.35+.5*sin(t*2.+s.w*60.)*.5;`);S.add(dust);
const G=[0,0,0,0,0,0].map(()=>{const g=new T.Group();S.add(g);return g});

// ===== 1 : two systems ignite
const A1=K.makeOrb(1.3),B1=K.makeCore(1.12);G[0].add(A1,B1);const pA=V(-1.45,1.55,0),pB=V(1.4,-1.05,0);A1.position.copy(pA);B1.position.copy(pB);
const warp=K.makePoints(2600,`float a=s.x*6.283,r=1.6+s.y*7.;p=vec3(cos(a)*r,sin(a)*r,mod(s.z*60.+t*sp,60.)-34.);c=p.x<0.?mix(MI,CY,s.w):mix(CO,AM,s.w);sz=.02+.05*s.w*s.w;o=.9;`,{sp:34});
const burstA=K.makePoints(2200,`vec3 d=normalize(s.xyz-.5+1e-4);float k=1.-exp(-max(0.,t)*2.2);p=o0+d*k*(1.+5.5*s.w);p+=(vec3(ns(p*1.2+t),ns(p*1.2+5.),ns(p*1.2+9.))-.5)*k;c=mix(MI,CY,s.x);sz=.035*(1.-.5*k);o=step(0.,t)*exp(-t*1.1)*1.6;`,{o0:pA});
const burstB=K.makePoints(2200,`vec3 d=normalize(s.xyz-.5+1e-4);d=mix(d,sign(d)*step(vec3(.58),abs(d)),.55);float k=1.-exp(-max(0.,t)*2.2);p=o0+d*k*(1.+5.5*s.w);c=mix(CO,AM,s.x);sz=.035*(1.-.5*k);o=step(0.,t)*exp(-t*1.1)*1.6;`,{o0:pB},2);
const streaks=[...Array(46)].map((_,i)=>{const b=K.makeBeam(hash(i)>.5?'#25d8c0':'#ff8040',{r:.012+.02*hash(i+5),base:.5,n:1,flow:2});G[0].add(b);return b});
const arcs=[0,1,2,3,4,5].map(i=>{const b=K.makeBeam(i%2?'#ff9a60':'#4dffd0',{r:.016-.0015*i,amp:.38+.1*i,flow:3,n:2,base:.75});G[0].add(b);return b});
const clash=K.glow('#ffffff',4);G[0].add(warp,burstA,burstB,clash);

// ===== 2 : versatile assistant
const A2=K.makeOrb(.92);G[1].add(A2);
const P2=[[2.15,2.55,U.chat],[1.95,2.35,U.image],[2.0,2.4,U.idea],[2.05,2.45,U.chart],[2.0,2.55,U.doc],[2.15,2.3,U.snippet]].map(([w,h,d],i)=>{const p=K.makePanel(w,h,d);G[1].add(p);p.beam=K.makeBeam([U.MINT,'#ff7ad9','#ffd76a',U.CYAN,'#6fc8ff','#c9a2ff'][i],{r:.013,n:3,flow:1.4});G[1].add(p.beam);return p});
const swirl=K.makePoints(2600,`float a=s.x*6.283+t*(.5+s.y)+s.w*3.,r=1.25+2.6*s.y;float y=(s.z-.5);p=vec3(cos(a)*r,y*2.4*s.y+sin(a*2.+t)*.2,sin(a)*r);c=mix(MI,CY,s.w);sz=.014+.016*s.w;o=.8;`);G[1].add(swirl);
const toks=new T.InstancedMesh(new K.RoundedBoxGeometry(.13,.13,.13,2,.035),new T.MeshStandardMaterial({metalness:.3,roughness:.12,envMapIntensity:2}),60);toks.frustumCulled=false;for(let i=0;i<60;i++)toks.setColorAt(i,new T.Color(['#19e8ae','#2ab4ff','#ff7ad9','#ffd76a','#c9a2ff'][i%5]));G[1].add(toks);

// ===== 3 : coding workstation
const mon=new T.Group();G[2].add(mon);
const metal=new T.MeshStandardMaterial({color:'#14171d',metalness:.95,roughness:.27,envMapIntensity:1.5}),black=new T.MeshStandardMaterial({color:'#020306',metalness:.6,roughness:.6});
const mk=(geo,mat,x,y,z,p)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m};
mk(new K.RoundedBoxGeometry(4.42,5.62,.2,4,.09),metal,0,.7,-.16,mon);mk(new T.PlaneGeometry(4.24,5.44),black,0,.7,-.055,mon);mk(new K.RoundedBoxGeometry(.5,2.2,.16,3,.06),metal,0,-2.3,-.42,mon);mk(new K.RoundedBoxGeometry(2.3,.1,1.4,3,.045),metal,0,-3.13,-.3,mon);
const pTree=K.makePanel(1.3,5.3,(c,t,w,h)=>U.tree(c,t,w,h,1.55),{glass:false,tint:'#ffb080',px:340}),pEd=K.makePanel(2.8,3.5,U.editor,{glass:false,tint:'#ffb080',px:360}),pTerm=K.makePanel(2.8,1.74,U.terminal,{glass:false,tint:'#ffb080',px:360});mon.add(pTree,pEd,pTerm);
const keysN=75,kb=new T.Group();G[2].add(kb);kb.position.set(0,-3.0,2.7);kb.rotation.x=.09;mk(new K.RoundedBoxGeometry(3.9,.12,1.45,3,.05),metal,0,0,0,kb);
const keyMat=new T.MeshStandardMaterial({color:'#1b1f27',roughness:.4,metalness:.3}),keys=new T.InstancedMesh(new K.RoundedBoxGeometry(.2,.1,.2,2,.03),keyMat,keysN);kb.add(keys);const keyGlow=new T.InstancedMesh(new T.PlaneGeometry(.245,.245),new T.MeshBasicMaterial({transparent:true,opacity:.9}),keysN);kb.add(keyGlow);
const agent=K.makeCore(.24);G[2].add(agent);const ray=K.makeBeam('#ffb070',{r:.012,amp:.03,flow:5,n:4,base:.9}),raySpot=K.glow('#ffb070',1.1);G[2].add(ray,raySpot);
const trail=K.makePoints(500,`float b=s.x*.9;float q=t-b;p=vec3(0);p=a0+(vec3(ns(vec3(q*2.,s.y*9.,1.)),ns(vec3(q*2.,s.y*9.,5.)),ns(vec3(q*2.,s.y*9.,8.)))-.5)*b*1.8;c=mix(CO,AM,s.z);sz=.025*(1.-b);o=1.-b;`,{a0:V(0,0,0)});G[2].add(trail);
const filesFly=[0,1,2,3,4].map(i=>{const p=K.makePanel(.62,.78,(c,t,w,h)=>{c.clearRect(0,0,w,h);U.file(c,w*.12,h*.5,h*.92,['#ff9a6a','#7fd4ff','#5dff9d','#c9a2ff','#ffd27a'][i])},{glass:false,px:200});G[2].add(p);return p});
const matrix=K.makePoints(1600,`p=vec3((s.x-.5)*14.,mod(s.y*12.-t*(.5+s.z),12.)-4.,-3.5-s.w*6.);p.x=floor(p.x*3.)/3.;c=mix(CO,AM,s.z);sz=.035;o=.55*step(.3,fract(s.w*7.+t));`);G[2].add(matrix);

// ===== 4 : side by side
const A4=K.makeOrb(.66),B4=K.makeCore(.56);G[3].add(A4,B4);
const L4=[U.chat,U.idea,U.chart],R4=[U.tree,U.editor,U.terminal];
const P4=[0,1,2].map(i=>[L4[i],R4[i]].map((d,j)=>{const f=d==U.tree?(c,t,w,h)=>U.tree(c,t,w,h,.72):d==U.editor?(c,t,w,h)=>U.editor(c,t+1.2*i,w,h,12):d;const p=K.makePanel(2.08,2.3,f,{px:360,tint:j?'#ffb080':'#9fffe0'});G[3].add(p);return p}));
const div=[0,1,2,3].map(i=>{const b=K.makeBeam(['#ffffff','#40ffcc','#ff8a50','#9fd8ff'][i],{r:i?.012:.016,amp:i?.2:.04,flow:2,n:4,base:i?.55:.5});G[3].add(b);return b});
const link4=[...Array(6)].map((_,i)=>{const b=K.makeBeam(i%2?U.CORAL:U.MINT,{r:.016,flow:1.8,n:2});G[3].add(b);return b});
const divP=K.makePoints(1500,`float y=mod(s.y*13.+t*(1.+2.*s.z)*(s.x>.5?1.:-1.),13.)-6.5;float a=s.w*6.283+t*3.;float r=.05+.35*s.z*s.z;p=vec3(cos(a)*r,y,sin(a)*r);c=p.x<0.?MI:CO;sz=.022;`);G[3].add(divP);

// ===== 5 : developer with both
const cloth=new T.MeshStandardMaterial({color:'#171b26',roughness:.72,metalness:.05,envMapIntensity:.8}),skin=new T.MeshStandardMaterial({color:'#8d5b43',roughness:.55}),hair=new T.MeshStandardMaterial({color:'#120d0c',roughness:.85,envMapIntensity:.55}),chairM=new T.MeshStandardMaterial({color:'#0b0d12',metalness:.7,roughness:.3});
const dev=new T.Group();G[4].add(dev);dev.position.set(0,-3.2,4.2);
const prof=[[.0,-.2],[.5,-.2],[.56,.1],[.54,.5],[.6,.95],[.66,1.3],[.6,1.52],[.4,1.68],[.2,1.76],[.0,1.78]].map(p=>new T.Vector2(p[0],p[1]));
const torso=mk(new T.LatheGeometry(new T.SplineCurve(prof).getPoints(40),48),cloth,0,0,0,dev);torso.scale.set(1.12,1,.66);
const hood=mk(new T.TorusGeometry(.27,.13,16,40),cloth,0,1.7,.06,dev);hood.rotation.x=1.25;hood.scale.set(1.1,1.15,1);
const head=new T.Group();head.position.set(0,2.2,-.05);dev.add(head);mk(new T.CylinderGeometry(.15,.18,.4,24),skin,0,-.36,.03,head);const sk=mk(new T.SphereGeometry(.33,40,32),skin,0,0,-.03,head);sk.scale.set(.88,1.1,1);
const hr=mk(new T.SphereGeometry(.36,48,40),hair,0,.06,.04,head);hr.scale.set(.92,1.07,1);{const p=hr.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i),n=1+.03*Math.sin(v.x*48+Math.sin(v.y*17)*2)+.02*Math.sin(v.y*31+v.z*20);p.setXYZ(i,v.x*n,v.y*n,v.z*n)}hr.geometry.computeVertexNormals()}
const band=mk(new T.TorusGeometry(.385,.035,14,48,Math.PI),chairM,0,.05,0,head);const cups=[-1,1].map(s=>{const g=mk(new T.CylinderGeometry(.15,.15,.12,32),chairM,s*.36,.0,0,head);g.rotation.z=1.571;const r=mk(new T.TorusGeometry(.1,.014,10,32),new T.MeshBasicMaterial({color:(s<0?K.cMint:K.cCoral).clone().multiplyScalar(2)}),s*.425,0,0,head);r.rotation.y=1.571;return g});
function limb(m,r){const q=new T.Mesh(new T.CapsuleGeometry(r,1,8,20),m);dev.add(q);q.set=(a,b)=>{const d=b.clone().sub(a);q.position.copy(a).addScaledVector(d,.5);q.scale.set(1,d.length()/(1+2*r)*1.12,1);q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())};return q}
const arms=[-1,1].map(s=>({s,u:limb(cloth,.19),f:limb(cloth,.145),h:mk(new T.SphereGeometry(.12,20,16),skin,0,0,0,dev)}));
const chair=mk(new K.RoundedBoxGeometry(1.3,1.35,.16,5,.08),chairM,0,.32,.62,dev);mk(new T.CylinderGeometry(.07,.07,1.6,16),chairM,0,-1,.3,dev);mk(new K.RoundedBoxGeometry(1.4,.18,1.1,4,.08),chairM,0,-.4,.2,dev);
const desk=mk(new K.RoundedBoxGeometry(6.4,.12,1.9,3,.05),new T.MeshStandardMaterial({color:'#0c1018',metalness:.75,roughness:.16,envMapIntensity:1.6}),0,-2.52,2.6,G[4]);
const edgeL=mk(new T.BoxGeometry(6.3,.02,.02),new T.MeshBasicMaterial({color:'#8fdcff'}),0,-2.5,3.56,G[4]);
const kb5=new T.Group();G[4].add(kb5);mk(new K.RoundedBoxGeometry(1.7,.05,.6,3,.02),metal,0,-2.42,3.0,kb5);const lap=mk(new T.PlaneGeometry(1.6,.5),new T.MeshBasicMaterial({color:'#2b6f86',transparent:true,opacity:.35}),0,-2.39,3.0,kb5);lap.rotation.x=-1.571;
const A5=K.makeOrb(.62),B5=K.makeCore(.52);G[4].add(A5,B5);
const p5a=K.makePanel(2.5,3.2,U.plan,{px:340,tint:'#9fffe0'}),p5b=K.makePanel(2.5,3.2,(c,t,w,h)=>U.editor(c,t,w,h,15),{px:340,tint:'#ffb080'}),p5c=K.makePanel(1.62,3.1,U.app,{px:400,tint:'#ffffff'});G[4].add(p5a,p5b,p5c);
const b5=[...Array(6)].map((_,i)=>{const b=K.makeBeam(['#40ffcc','#7fe8ff','#ffd0a0'][i%3],{r:.014,flow:1.5,n:2,base:.25});G[4].add(b);return b});
const bLinkA=K.makeBeam(U.MINT,{r:.02,n:2,flow:2}),bLinkB=K.makeBeam(U.CORAL,{r:.02,n:2,flow:2});G[4].add(bLinkA,bLinkB);
const cubes5=new T.InstancedMesh(new K.RoundedBoxGeometry(.17,.17,.17,2,.03),new T.MeshStandardMaterial({metalness:.4,roughness:.2,emissive:'#ffffff',emissiveIntensity:.0}),90);cubes5.frustumCulled=false;for(let i=0;i<90;i++)cubes5.setColorAt(i,new T.Color());G[4].add(cubes5);

// ===== 6 : one ecosystem
const A6=K.makeOrb(1.25),B6=K.makeCore(1);G[5].add(A6,B6);
const galaxy=K.makePoints(15000,`float arm=floor(s.x*4.);float r=pow(s.y,.62)*17.*g+.3;float a=arm*1.5708+r*.42-t*(.55/(1.+r*.12))+pow(abs(s.w-.5)*2.,2.)*sign(s.w-.5)*.72;float th=(s.z-.5)*(1.6/(1.+r*.16))*(.4+g);p=vec3(cos(a)*r,th+sin(r*.8-t*2.)*.12,sin(a)*r);
 float w=mod(arm,2.);c=w<.5?mix(MI,CY,s.w):mix(CO,AM,s.w);c=mix(vec3(1.,.95,.9),c,smoothstep(0.,4.,r));sz=.045+.11*pow(s.z*s.w,3.);o=(.45+.65*s.w)*(1.+2.*exp(-abs(r-wv)*1.2));`,{g:0,wv:-10});
const trails=K.makePoints(5000,`float side=s.x>.5?1.:-1.;float b=s.y*1.6;float q=t-b*.35;float R0=rr+b*.55;float a=ph-b*1.5+(side>0.?3.1416:0.);p=vec3(cos(a)*R0,sin(a)*R0*.75,sin(a)*R0*.6)+(vec3(s.z,s.w,fract(s.z*17.))-.5)*(.15+b*.7);c=side<0.?mix(MI,CY,s.w):mix(CO,AM,s.w);sz=.03*(1.2-b*.5);o=(1.-b/1.6);`,{rr:2,ph:0});
const nova=K.makePoints(6000,`vec3 d=normalize(s.xyz-.5+1e-4);float k=1.-exp(-max(0.,t)*1.5);p=d*k*(2.+13.*s.w);p.y*=.7;c=s.x>.5?mix(MI,CY,s.w):mix(CO,AM,s.w);sz=.05;o=step(0.,t)*exp(-t*.75)*1.8;`);
G[5].add(galaxy,trails,nova);
const novaRing=[0,1,2].map(i=>{const m=new T.Mesh(new T.TorusGeometry(1,.012,8,200),new T.MeshBasicMaterial({color:['#bffff0','#ffb27a','#ffffff'][i],transparent:true,blending:T.AdditiveBlending,depthWrite:false}));G[5].add(m);return m});
const nodes=[...Array(26)].map((_,i)=>{const r=4+hash(i+2)*8.5,a=i*2.399,m=new T.Mesh(i%2?new K.RoundedBoxGeometry(.5,.5,.5,3,.06):new T.SphereGeometry(.3,28,20),new T.MeshStandardMaterial({color:i%2?'#3a201a':'#12302f',metalness:.95,roughness:.16,emissive:i%2?K.cCoral:K.cMint,emissiveIntensity:.09,envMapIntensity:2.4}));m.d={r,a,y:(hash(i+70)-.5)*3};const gl=K.glow(i%2?K.cCoral:K.cMint,1.9);gl.material.opacity=.15;m.add(gl);const b=K.makeBeam(i%2?U.CORAL:U.MINT,{r:.018,n:3,flow:1.1,base:.22});G[5].add(m,b);m.b=b;return m});
const P6=[U.chat,U.editor,U.image,U.terminal,U.chart,(c,t,w,h)=>U.tree(c,t,w,h,.8)].map((d,i)=>{const p=K.makePanel(2,2.3,d,{px:220});G[5].add(p);return p});

// ===== post
const rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:4});const comp=new EffectComposer(R,rt);comp.setPixelRatio(1);comp.setSize(W,H);comp.addPass(new RenderPass(S,cam));
const bloom=new UnrealBloomPass(new T.Vector2(W/2,H/2),.4,.55,.95);const bs=bloom.setSize.bind(bloom);bloom.setSize=()=>bs(W/2,H/2);bs(W/2,H/2);comp.addPass(bloom);
const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0},zoom:{value:0},ca:{value:.0015},fl:{value:new T.Vector4(1,1,1,0)},fade:{value:1},ctr:{value:new T.Vector2(.5,.5)},whip:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:K.NOISE+`varying vec2 u;uniform sampler2D tDiffuse;uniform float t,zoom,ca,fade,whip;uniform vec4 fl;uniform vec2 ctr;
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec2 d=u-ctr;vec3 c=vec3(0);float r2=dot(u-.5,u-.5);float j=wn(gl_FragCoord.xy+vec2(floor(t*30.)*37.,floor(t*30.)*11.));
  if(zoom>.012||whip>.002){for(int i=0;i<14;i++){float k=(float(i)+j)/14.;vec2 q=u-d*k*zoom+vec2((k-.5)*whip,0.);vec2 o=d*ca*(1.+zoom*2.)*(k-.3);c+=vec3(texture2D(tDiffuse,q+o).r,texture2D(tDiffuse,q).g,texture2D(tDiffuse,q-o).b);}c/=14.;}
  else{vec2 o=(u-.5)*ca*(.5+4.*r2);c=vec3(texture2D(tDiffuse,u+o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-o).b);}
  c+=fl.rgb*fl.w*(.6+.8*exp(-dot(d,d)*7.));c=aces(c*1.12);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.28);c*=1.-r2*.75;c+=(j-.5)*.022;gl_FragColor=vec4(c*fade,1.);}`});comp.addPass(fin);

// ===== timeline
const T1=5,T2=13,T3=21,T4=30,T5=40,BOUNDS=[0,T1,T2,T3,T4,T5,DUR+1];
export const IMPACTS=[[.35,1,1.6,'#3dffcf'],[.95,1.1,1.6,'#ff8a4d'],[2.55,.7,3,'#ffffff'],[T1,1,2.4,'#5dffd8'],[T2,.8,3,'#ffb27a'],[17.75,.45,4,'#ffb27a'],[T3,1.1,2.4,'#ffffff'],[23.8,.4,4,'#ffffff'],[26.3,.45,4,'#ffffff'],[T4,.8,3,'#bfe9ff'],[37.6,.7,3,'#ffffff'],[T5,.7,3,'#ffffff'],[43.2,1.7,1.7,'#fff2e0']];
const CAM=[
 [[0,0,.6,27,0,.3,0,.25,58],[.5,-.6,.8,16,-.5,.7,0,.08,50],[1.1,.3,.3,14.6,.2,.2,0,-.05,46],[2.5,-1.6,.5,13.6,0,.2,0,-.06,43],[3.7,1.5,-.4,13.8,0,.25,0,.07,42],[4.35,.2,.7,10,-.5,.8,0,.03,44],[5,-1.4,1.52,1.55,-1.45,1.55,0,-.12,66]],
 [[5,0,0,3.2,0,0,0,.18,64],[5.9,.5,.2,10.6,0,.05,0,.03,46],[8,-1.9,.9,12.4,0,0,0,-.03,42],[10.3,2.0,-.6,11.8,0,-.05,0,.03,42],[12.3,-.4,.2,12.2,0,.1,0,-.02,42],[13,-2.4,.4,5.5,-3.4,.5,0,-.1,56]],
 [[13,4.4,.4,8,2,.6,0,.1,54],[14,1.8,.9,11.4,.1,.1,0,.02,42],[15.2,-.6,1.0,9.2,.1,.4,0,-.02,42],[16.4,1.7,1.9,5.5,.55,1.5,0,-.05,42],[17.6,-.3,-.3,5.6,.45,-.5,0,.04,42],[19,-5.6,1.5,10.6,0,.5,.6,-.03,42],[20.3,-2.6,.9,12,0,.5,.4,0,42],[21,0,.6,6.5,0,.8,0,.0,60]],
 [[21,0,4.4,5.2,0,4,0,.0,60],[21.8,-.4,3.4,10.6,0,2.7,0,-.03,44],[23.6,.7,1.4,10.7,0,1.2,0,.02,42],[25.9,-.7,-1.5,10.7,0,-1.0,0,-.02,42],[27.6,.3,.2,13.0,0,.15,0,.0,42],[29.3,-.5,.5,12.6,0,.3,0,.02,42],[30,0,1.2,7,0,1.6,0,.0,60]],
 [[30,0,.4,18,0,.2,0,-.08,56],[31,.9,.0,13.6,0,.15,0,-.01,43],[32.4,-.9,.7,10.8,-.6,.6,0,.02,42],[34.2,-1.1,1.3,7.6,-1.0,1.15,0,-.02,42],[35.9,.2,1.8,8.4,.3,1.4,0,.02,42],[37.2,.7,1.1,10.2,.15,1.0,0,.02,42],[38.4,.2,.5,12.0,0,.35,0,-.01,42],[39.5,-.5,.5,11.6,0,.4,0,-.01,42],[40,0,2.6,6.5,0,3.2,0,.05,60]],
 [[40,0,.3,6.5,0,0,0,-.1,60],[41,1.4,.7,10.6,0,0,0,.02,44],[42.5,-1.0,.5,9.2,0,0,0,-.04,42],[43.15,-.3,.3,6.6,0,0,0,-.08,38],[43.6,.2,.6,10,0,0,0,.02,50],[45.2,3,4,15,0,.1,0,.05,45],[47.5,1,11.5,21,0,-.3,0,.03,43],[50,-4,19,25,0,-.6,0,-.05,42]]];
const tmp=new T.Matrix4(),tq=new T.Quaternion(),tv=V(),ts=V(),te=new T.Euler(),col=new T.Color();const inst=(m,i,x,y,z,s,rx=0,ry=0,rz=0)=>{te.set(rx,ry,rz);tmp.compose(tv.set(x,y,z),tq.setFromEuler(te),ts.setScalar(Math.max(s,.0001)));m.setMatrixAt(i,tmp)};
const cL=K.cMint,cR=K.cCoral;
function pal(L,Rr){sky.material.uniforms.cL.value.copy(L);sky.material.uniforms.cR.value.copy(Rr);const u=floor.material.uniforms;u.cL.value.copy(L);u.cR.value.copy(Rr)}

const SC=[
t=>{pal(cL,cR);floor.position.y=-3.6;const ea=ss(.3,.75,t),eb=lin(.55,1.5,t);
  A1.scale.setScalar(Math.max(.001,back(lin(.33,.95,t))));A1.up2(t+3,.5+1.5*pulse(t,.35,1.5)+.9*ss(2,3,t),1);B1.up2(t+2,{asm:eb,spread:1.08+.35*pulse(t,2.55,2),e:.6+1.6*pulse(t,.95,1.5)+.8*ss(2,3,t)});
  A1.visible=t>.3;B1.visible=t>.5;A1.position.set(pA.x,pA.y+Math.sin(t*1.7)*.09,0);B1.position.set(pB.x,pB.y+Math.sin(t*1.7+2)*.09,0);
  warp.u.t.value=t;warp.u.al.value=1.5*(1-ss(.6,1.8,t))+.18+ss(4.2,5,t);burstA.u.t.value=t-.35;burstB.u.t.value=t-.95;
  streaks.forEach((b,i)=>{const a=hash(i+1)*6.283,r=1.3+hash(i+2)*4.5,z=((hash(i+3)*70+t*46)%70)-40;b.set(V(Math.cos(a)*r,Math.sin(a)*r,z),V(Math.cos(a)*r,Math.sin(a)*r,z+5),t,{a:(1-ss(.7,1.7,t))*1.2+ss(4.3,4.9,t)})});
  arcs.forEach((b,i)=>{const on=ss(1.7,2.5,t)*(1-ss(4.3,4.7,t));b.set(pA,pB,t+i*3.1,{a:on*(.35+.65*(hash(Math.floor(t*18)+i*7)>.35)),bend:V((i-2.5)*.35,(i-2.5)*.3,.4)})});
  clash.position.set(-.02,.25,.3);clash.material.opacity=ss(2.1,2.6,t)*(1-ss(4.3,4.7,t))*(.5+.4*hash(Math.floor(t*24)));clash.scale.setScalar(1.1+1.6*pulse(t,2.55,3));
  floor.material.uniforms.w1.value.set(pA.x,0,(t-.35)*7,1.8*pulse(t,.35,1.3));floor.material.uniforms.w2.value.set(pB.x,0,(t-.95)*7,1.8*pulse(t,.95,1.3));
  key.position.set(-1.5,1.4,2.2);warm.position.set(1.5,-1,2.2);key.intensity=60*ea;warm.intensity=60*eb},
t=>{const u=t-T1;pal(cL,K.cCyan);floor.position.y=-4.4;A2.up2(t,1+.6*Math.sin(u*2.6)**2,1);A2.position.y=Math.sin(u*1.3)*.1;
  P2.forEach((p,i)=>{const up=i%2==0,k=Math.floor(i/2),a=k*2.094+(up?0:.9)+(up?1:-1)*u*.62+(up?.1:0),st=.35+i*.17,o=outExpo((u-st)*1.1),r=2.0*o,x=Math.sin(a)*r*.8,z=Math.cos(a)*r*1.35,y=(up?2.28:-2.3)*o+Math.sin(u*1.4+i*2)*.09;
    p.position.set(x,y,z);p.rotation.set(up?.07:-.07,Math.sin(a)*.62,Math.sin(u+i)*.025);p.scale.setScalar(.4+.6*o);p.set(u-st,lin(st,st+.7,u),1);
    p.beam.set(A2.position,V(x*.85,y-Math.sign(y)*.95,z*.9),t+i,{a:o*.9,k:o,bend:V(0,0,.5)})});
  swirl.u.t.value=t;for(let i=0;i<60;i++){const q=(u*.42+hash(i))%1,j=i%6,pp=P2[j].position,o=inOut(q),inn=i%3==0?1-o:o,w=Math.sin(q*3.14);inst(toks,i,pp.x*inn*.9+(hash(i+5)-.5)*w*1.5,pp.y*inn*.8+(hash(i+6)-.5)*w,pp.z*inn+w*.7,w*(.45+.6*hash(i+8))*ss(.6,1.3,u),t*2+i,t*1.6+i)}toks.instanceMatrix.needsUpdate=true;
  key.position.set(-1.5,1,3);warm.position.set(3,-2,3);key.intensity=50;warm.intensity=12},
t=>{const u=t-T2;pal(K.cCoral,K.cAmber);floor.position.y=-3.2;const lift=ss(4.9,5.9,u)*(1-ss(7.3,7.9,u));
  pTree.position.set(-1.42,.7,.0+lift*.55);pEd.position.set(.68,1.6,lift*1.35);pTerm.position.set(.68,-1.08,lift*2.1);[pTree,pEd,pTerm].forEach((p,i)=>{p.set(u+.25,lin(.0+i*.12,.75+i*.12,u),1);p.mat.uniforms.b.value=1.05});
  const cy=Math.floor((u+.25)/U.CYC),q=((u+.25)/U.CYC)%1,e=U.ERR[cy%4],row=(3.5*.5-3.5*.115)-e*(3.5*.885-.055)/17,tx=.68-1.05+2.0*(q<.42?1-q*1.6:lin(.45,.78,q)*.8),target=V(tx,1.6+row,.02+lift*1.35);
  const ap=V(Math.min(target.x+.55,.95)+.2*Math.sin(u*2.1),target.y+.5+.22*Math.sin(u*3.1),target.z+1.0+.15*Math.sin(u*1.7));agent.position.copy(ap);agent.visible=u>.8;agent.up2(t,{asm:lin(.8,1.5,u),spread:1.05+.12*Math.sin(u*9),e:2.4,spin:3});ray.set(ap,target,t,{a:u>1.3?1:0});raySpot.position.copy(target);raySpot.material.opacity=u>1.3?.55+.25*Math.sin(t*31):0;trail.u.t.value=t;trail.u.a0.value.copy(ap);trail.visible=u>1.2;
  for(let i=0;i<keysN;i++){const c=i%15,r=Math.floor(i/15),b=Math.floor(t*11),hit=(hash(b*3.3+i*.77)>.94?1:0)*Math.sin((t*11%1)*3.14);inst(keys,i,-1.72+c*.246,.1-hit*.05,-.5+r*.25,1);inst(keyGlow,i,-1.72+c*.246,.064,-.5+r*.25,1,-1.571);col.copy(K.cCoral).lerp(K.cAmber,c/15).multiplyScalar(.35+.3*Math.sin(t*4-c*.5+r)+hit*4);keyGlow.setColorAt(i,col)}keys.instanceMatrix.needsUpdate=keyGlow.instanceMatrix.needsUpdate=keyGlow.instanceColor.needsUpdate=true;
  filesFly.forEach((p,i)=>{const s=4.7+i*.32,k=(u-s)/2.5;p.set(u,k>0&&k<1?1:0,ss(0,.08,k)*(1-ss(.92,1,k)));p.mat.uniforms.b.value=1.15;p.mesh.renderOrder=4;const a=i*1.3+k*3.4;p.position.set(-1.0+Math.cos(a)*(1.7+i*.12)*1.05,.2+k*3.4+Math.sin(i*3)*1.1,1.3+Math.sin(a)*1.2);p.rotation.set(0,-.5+Math.sin(a)*.8,.15*Math.sin(a))});
  matrix.u.t.value=t;key.position.set(-3,3,3);warm.position.set(.5,.5,3);key.intensity=6;warm.intensity=22},
t=>{const u=t-T3;pal(cL,cR);floor.position.y=-5.3;const ys=[1.72,-.78,-3.28],bt=[.35,2.6,5.1].map(x=>x);
  A4.position.set(-1.12,3.95+Math.sin(u*1.6)*.08,0);B4.position.set(1.12,3.95+Math.sin(u*1.6)*.08,0);const beat=pulse(u,.35,2)+pulse(u,2.8,2)+pulse(u,5.3,2)+.5*pulse((u*1.6)%1,0,3);A4.up2(t,.8+beat,1);B4.up2(t,{e:.7+beat,spread:1.05+.2*Math.min(1,beat)});
  P4.forEach((pr,i)=>pr.forEach((p,j)=>{const s=[.2,1.5,3.9][i],o=outExpo((u-s)*.9),sg=j?1:-1;p.position.set(sg*(1.17+(1-o)*3.5),ys[i]+Math.sin(u*1.3+i)*.04,(1-o)*2+.12*Math.sin(u*1.1+i*1.7));p.rotation.set(0,-sg*(.2+(1-o)*1.4)+.07*Math.sin(u*.9),0);p.set(u-s,lin(s,s+.6,u),1)}));
  div.forEach((b,i)=>b.set(V(0,-6.5,-.1),V(0,7,-.1),t+i*5,{a:(i?.8:1)*(1+pulse(u,0,2)*2)}));divP.u.t.value=t;
  link4.forEach((b,i)=>{const j=i%2,k=Math.floor(i/2),sg=j?1:-1,x=0,s=[.2,1.5,3.9][k],y1=k?ys[k-1]-1:3.95,y2=ys[k]+.9;b.set(V(sg*(k?2.15:1.7),y1,.1),V(sg*2.15,y2,.1),t,{k:lin(s+.2,s+.8,u),bend:V(sg*.35,0,.2)})});
  key.position.set(-1.6,2-u*.3,3.2);warm.position.set(1.6,2-u*.3,3.2);key.intensity=warm.intensity=22},
t=>{const u=t-T4;pal(cL,cR);floor.position.y=-4.9;const sw=ss(4.8,6.4,u),fin5=ss(7.5,8.2,u);
  A5.position.set(-1.5,3.55+Math.sin(u*1.7)*.07,-.2);B5.position.set(1.5,3.55+Math.sin(u*1.7+1)*.07,-.2);A5.up2(t,.8+.9*(1-sw)*Math.abs(Math.sin(u*2)),1);B5.up2(t,{e:.7+1.3*sw*Math.abs(Math.sin(u*2.4)),spread:1.05+.12*sw,asm:1});
  p5a.position.set(-1.42-fin5*.25,1.05+Math.sin(u*1.2)*.05,.2-fin5*.8);p5a.rotation.y=.3+fin5*.25;p5a.set(u-.5,lin(.45,1.2,u));p5b.position.set(1.42+fin5*.25,1.05+Math.sin(u*1.2+1)*.05,.2-fin5*.8);p5b.rotation.y=-.3-fin5*.25;p5b.set(Math.max(0,u-4.3),lin(4.2,5,u));
  const c5=back(lin(7.45,8.2,u));p5c.set(u-7.5,lin(7.45,8.1,u));p5c.position.set(0,1.2+Math.sin(u*2)*.05,1.5);p5c.scale.setScalar(.5+.5*c5);p5c.rotation.y=(1-ss(7.45,8.6,u))*2.6+Math.sin(u*1.5)*.14;
  bLinkA.set(A5.position,V(-1.5,2.55,.3),t,{k:lin(.6,1,u)});bLinkB.set(B5.position,V(1.5,2.55,.3),t,{k:lin(3.9,4.3,u)});
  b5.forEach((b,i)=>b.set(V(-.7,.1+i*.38,.45),V(.7,.1+i*.38,.45),t+i*.37,{a:ss(3.6,4.2,u)*(1-ss(7.2,7.7,u)),k:lin(3.6+i*.1,4.3+i*.1,u),bend:V(0,.35,1.5)}));
  for(let i=0;i<90;i++){const s=3.7+i*.036,k=lin(s,s+.95,u),o=inOut(k),y0=2.1-(i%6)*.4,gx=(i%6-2.5)*.27,gy=Math.floor(i/6)*.205-.25;let x=lerp(-1.4,1.4,o),y=y0+Math.sin(k*3.14)*.9,z=.5+Math.sin(k*3.14)*1.6,sc=k>0&&k<1?Math.sin(k*3.14)*1.05:0;
    const m=lin(7+i*.004,7.5+i*.002,u);if(m>0&&u<7.95){x=lerp(1.4,gx,inOut(m));y=lerp(1,gy,inOut(m));z=lerp(.5,1.5,m)+Math.sin(m*3.14)*.8;sc=Math.min(1,m*3)*(1-ss(7.6,7.95,u))}
    inst(cubes5,i,x,y,z,sc,t*3+i,t*2+i,0);col.copy(K.cMint).lerp(K.cCoral,ss(.35,.65,m>0?hash(i):k)).multiplyScalar(1.6);cubes5.setColorAt(i,col)}cubes5.instanceMatrix.needsUpdate=cubes5.instanceColor.needsUpdate=true;
  const look=lerp(.42,-.42,ss(3.9,4.8,u))*(1-fin5)*ss(.5,1.4,u);head.rotation.set(-.06-.1*fin5+.03*Math.sin(u*2.2),look,.04*Math.sin(u*1.3));torso.rotation.y=look*.25;torso.scale.y=1+.008*Math.sin(u*2);
  arms.forEach(({s,u:up,f,h},i)=>{const ty=Math.sin(t*17+i*2)*.035*(hash(Math.floor(t*3)+i)>.25),x=s*(.42+.12*Math.sin(t*1.3+i)),sh=V(s*.63,1.36,0),el=V(s*.98,.62,-.28),ha=V(x,.86+ty,-1.12);up.set(sh,el);f.set(el,ha);h.position.copy(ha);h.scale.set(.9,.55,1.2)});
  lap.material.opacity=.3+.2*Math.sin(t*13);key.position.set(-2.4,1.2,2.2);warm.position.set(2.4,1.2,2.2);key.intensity=42+12*(1-sw);warm.intensity=34+14*sw},
t=>{const u=t-T5,M=3.2;pal(cL,cR);floor.position.y=-4.6;floor.material.uniforms.op.value=1-ss(M,M+.5,u);floor.visible=u<M+.5;const m=u>M,r=2.05*Math.pow(1-ss(.4,M,u),.8),ph=.4+u*1.5+Math.pow(Math.max(0,Math.min(u,M)),3)*.22,g=outExpo((u-M)*.42);
  const o=(a)=>V(Math.cos(a)*r,Math.sin(a)*r*.75,Math.sin(a)*r*.6);if(!m){A6.position.copy(o(ph));B6.position.copy(o(ph+Math.PI))}else{A6.position.set(0,0,0);B6.position.set(0,0,0)}
  const ch=ss(1.5,M,u);A6.mat.uniforms.mixW.value=m?1:0;const mk6=m?back((u-M)*1.3):0;A6.ls=m?.37:1;A6.off=-.48*mk6;B6.ls=m?.6:1;B6.off=.95*mk6;A6.up2(t,1+ch+1.2*pulse(u,M,.8),1);A6.scale.setScalar(m?1.0+1.15*back((u-M)*1.4):.8-.12*ch);B6.scale.setScalar(m?.7+.39*back((u-M)*1.4):.8-.12*ch);B6.up2(t,{e:1.6+ch+pulse(u,M,.7),spread:1.05+.1*Math.sin(u*2)+.5*pulse(u,M,1.6)});
  trails.u.t.value=t;trails.u.rr.value=r;trails.u.ph.value=ph;trails.u.al.value=ss(0,.5,u)*(1-ss(M-.1,M+.25,u));nova.u.t.value=u-M;nova.visible=m;galaxy.visible=u>M-.1;galaxy.u.t.value=t;galaxy.u.g.value=g;galaxy.u.wv.value=((u-M)*5)%16;galaxy.u.al.value=1.7*ss(M,M+.6,u);
  novaRing.forEach((q,i)=>{q.visible=m;const k=u-M-i*.12;q.scale.setScalar(Math.max(.01,k*(9-i*1.6)));q.material.opacity=pulse(k,0,1.5);q.rotation.set(1.571+(i-1)*.5,(i-1)*.45,0)});
  nodes.forEach((n,i)=>{const k=back((u-M-.5-i*.05)*1.2);n.visible=k>0;const a=n.d.a-u*.12*(1+3/n.d.r);n.position.set(Math.cos(a)*n.d.r*k,n.d.y*k+Math.sin(u*1.2+i)*.18,Math.sin(a)*n.d.r*k);n.scale.setScalar(Math.max(.001,k)*(.8+.7*hash(i)));n.rotation.set(t*.8+i,t+i,0)});nodes.forEach((n,i)=>{const k=back((u-M-.5-i*.05)*1.2);const nx=nodes[(i+1)%26];n.b.set(i%3?V(0,0,0):nx.position,n.position,t+i*.7,{a:k>0?.9:0,k:clamp((u-M-.9-i*.05)*1.5),bend:V(0,.9,0)})});
  P6.forEach((p,i)=>{const k=outExpo((u-M-.9-i*.12)*.8),a=i*1.047-u*.2+.4,rr=5.4+(i%2)*1.6;p.position.set(Math.cos(a)*rr*k,(1.15+.75*(i%3))*k*(i%2?-.75:1)+Math.sin(u+i)*.15-Math.max(0,Math.sin(a))*3.2*k,Math.sin(a)*rr*k);p.quaternion.copy(cam.quaternion);p.set(u-M,k>0?lin(0,1,(u-M-.9-i*.12)*1.2):0);p.scale.setScalar(.9)});
  key.position.set(-2.5,1.5,3);warm.position.set(2.5,1.5,3);key.intensity=warm.intensity=30+120*pulse(u,M,1.2)}];

export function seek(t){
  t=clamp(t,0,DUR-1e-4);let s=0;while(t>=BOUNDS[s+1])s++;G.forEach((g,i)=>g.visible=i==s);
  floor.visible=true;floor.material.uniforms.op.value=1;floor.material.uniforms.w1.value.w=floor.material.uniforms.w2.value.w=0;
  const c=track(CAM[s],t);let sh=0,f=0;col.set(0);const F=fin.uniforms;F.fl.value.w=0;for(const[at,a,k,cc]of IMPACTS){const p=a*pulse(t,at,k);sh+=p;const w=a*pulse(t,at,k*3.6)*(cc=='#ffffff'?.12:.45);if(w>F.fl.value.w){col.set(cc);F.fl.value.set(col.r,col.g,col.b,w)}}
  const n=(q,o)=>Math.sin(t*q+o)*.6+Math.sin(t*q*2.3+o*2)*.4,am=.035+.0*sh,sk2=Math.min(sh,1.6)*.09;
  cam.position.set(c[0]+n(.9,1)*am+n(31,2)*sk2,c[1]+n(.8,4)*am+n(37,5)*sk2,c[2]);cam.up.set(Math.sin(c[6]),Math.cos(c[6]),0);cam.fov=c[7];cam.lookAt(c[3]+n(.7,7)*am,c[4]+n(.75,9)*am,c[5]);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  K.view.cam=cam;sky.position.copy(cam.position);sky.material.uniforms.t.value=t;floor.material.uniforms.t.value=t;dust.u.t.value=t;SC[s](t);
  let z=0,wh=0;for(const b of [T1,T3,T4,T5]){z=Math.max(z,.55*Math.pow(lin(b-.55,b,t),2.2)*(t<b?1:0),.5*pulse(t,b,6.5))}z=Math.max(z,.3*pulse(t,0,2.2),.34*pulse(t,43.2,3.5),.12*pulse(t,.95,5));wh=Math.max(.5*Math.pow(lin(T2-.45,T2,t),2)*(t<T2?1:0),.5*pulse(t,T2,6));
  F.zoom.value=z;F.whip.value=wh;F.ca.value=.0012+.012*Math.min(1,sh);F.t.value=t;F.fade.value=1-ss(49.45,49.97,t)*.9;bloom.strength=.34+.16*Math.min(1.5,sh);
  K.paintVisible();comp.render();
}
window.seek=seek;window.DUR=DUR;window.grab=q=>R.domElement.toDataURL('image/jpeg',q).split(',')[1];
window.renderAudio=async()=>{const o=new OfflineAudioContext(2,48000*DUR,48000);soundtrack(o,o.destination);const b=await o.startRendering();const a=[b.getChannelData(0),b.getChannelData(1)],n=b.length,v=new Int16Array(n*2);for(let i=0;i<n;i++)for(let c=0;c<2;c++)v[i*2+c]=Math.max(-1,Math.min(1,a[c][i]))*32767;let s='';const u=new Uint8Array(v.buffer);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
// Live playback: starts on its own; browsers only allow sound after a click, which restarts from 0 with audio.
if(!location.hash.includes('render')){let ac=null,t0=performance.now();const loop=()=>{const t=ac?ac.currentTime-ac.t0:(performance.now()-t0)/1000;seek(Math.max(0,t));if(t<DUR)requestAnimationFrame(loop)};loop();
  document.getElementById('stage').onclick=()=>{if(ac)ac.close();const was=ac?ac.currentTime-ac.t0:(performance.now()-t0)/1000;ac=new AudioContext();ac.t0=.1;soundtrack(ac,ac.destination,.1);if(was>=DUR)loop()}}
