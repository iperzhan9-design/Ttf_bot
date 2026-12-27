// Every interface here is drawn from shapes only: no fillText anywhere, so no letter can ever appear.
import {clamp,lerp,ss,lin,outExpo,back,hash,inOut} from './util.js';
export const MINT='#2df0b8',CYAN='#38c8ff',CORAL='#ff7d4a',AMBER='#ffc070';
const SYN=['#ff8b5e','#7fd4ff','#c9a2ff','#9be88a','#ffd27a','#d7dee8','#7f8ea3'];
export const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,Math.max(0,w),Math.max(0,h),Math.min(r,Math.max(0,w)/2,Math.max(0,h)/2))};
const bar=(c,x,y,w,h,col,a=1)=>{if(w<=0||a<=0)return;c.save();c.globalAlpha*=a;c.fillStyle=col;rr(c,x,y,w,h,h/2);c.fill();c.restore()};
const disc=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,Math.max(0,r),0,7);c.fill()};
export function win(c,w,h,acc,solid=.8,dots=true){
  c.clearRect(0,0,w,h);const g=c.createLinearGradient(0,0,w,h);
  g.addColorStop(0,`rgba(16,26,40,${solid})`);g.addColorStop(1,`rgba(5,9,18,${solid})`);
  rr(c,5,5,w-10,h-10,34);c.fillStyle=g;c.fill();
  c.lineWidth=5;c.strokeStyle=acc;c.globalAlpha=.85;c.stroke();c.globalAlpha=1;
  if(dots){c.fillStyle='rgba(255,255,255,.05)';rr(c,8,8,w-16,58,30);c.fill();
    ['#ff6159','#ffbd2e','#28c941'].forEach((k,i)=>disc(c,42+i*30,38,9,k))}
}
export const check=(c,x,y,s,col,k=1)=>{c.save();c.strokeStyle=col;c.lineWidth=s*.28;c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(x-s*.6,y);
  c.lineTo(x-s*.6+s*.45*Math.min(1,k*2),y+s*.45*Math.min(1,k*2));if(k>.5)c.lineTo(lerp(x-s*.15,x+s*.7,k*2-1),lerp(y+s*.45,y-s*.5,k*2-1));c.stroke();c.restore()};
const cross=(c,x,y,s,col)=>{c.save();c.strokeStyle=col;c.lineWidth=s*.28;c.lineCap='round';c.beginPath();c.moveTo(x-s*.45,y-s*.45);c.lineTo(x+s*.45,y+s*.45);c.moveTo(x+s*.45,y-s*.45);c.lineTo(x-s*.45,y+s*.45);c.stroke();c.restore()};
// one syntax-coloured line; k = typed fraction. returns x of the caret
function codeLine(c,x,y,maxW,h,seed,k=1,tint){
  const indent=[0,1,1,2,2,3,2,1,1,2,0][Math.floor(seed)%11];let px=x+indent*h*2.1,n=2+Math.floor(hash(seed)*4),tot=0;const seg=[];
  for(let i=0;i<n;i++){const w=h*(1.6+hash(seed*3.1+i)*5.2);seg.push(w);tot+=w+h*.7}
  const lim=Math.min(tot,maxW-(px-x))*k;let used=0;
  for(let i=0;i<n;i++){const w=Math.min(seg[i],lim-used);if(w<=0)break;bar(c,px,y-h/2,w,h,tint||SYN[Math.floor(hash(seed*7.7+i)*SYN.length)],tint?1:.95);px+=w+h*.7;used+=seg[i]+h*.7}
  return px;
}
export function folder(c,x,y,s,col){c.fillStyle=col;rr(c,x,y-s*.42,s*.5,s*.3,s*.08);c.fill();rr(c,x,y-s*.28,s,s*.7,s*.1);c.fill();c.fillStyle='rgba(255,255,255,.25)';rr(c,x,y-s*.12,s,s*.54,s*.1);c.fill()}
export function file(c,x,y,s,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y-s*.5);c.lineTo(x+s*.5,y-s*.5);c.lineTo(x+s*.78,y-s*.2);c.lineTo(x+s*.78,y+s*.5);c.lineTo(x,y+s*.5);c.fill();c.fillStyle='rgba(0,0,0,.35)';for(let i=0;i<3;i++)c.fillRect(x+s*.14,y-s*.1+i*s*.18,s*.48,s*.07)}
function bulb(c,x,y,s,lit){
  c.save();c.translate(x,y);const g=c.createRadialGradient(0,0,s*.1,0,0,s*2.1);g.addColorStop(0,`rgba(255,226,130,${.55*lit})`);g.addColorStop(1,'rgba(255,200,80,0)');c.fillStyle=g;c.fillRect(-s*2.1,-s*2.1,s*4.2,s*4.2);
  c.lineWidth=s*.1;c.lineCap=c.lineJoin='round';c.strokeStyle=`rgba(255,${200+30*lit},${120+60*lit},1)`;c.fillStyle=`rgba(255,215,110,${.12+.5*lit})`;
  c.beginPath();c.arc(0,-s*.15,s*.72,Math.PI*.78,Math.PI*2.22);c.lineTo(s*.3,s*.78);c.lineTo(-s*.3,s*.78);c.closePath();c.fill();c.stroke();
  c.beginPath();c.moveTo(-s*.28,s*.98);c.lineTo(s*.28,s*.98);c.moveTo(-s*.16,s*1.17);c.lineTo(s*.16,s*1.17);
  c.stroke();c.beginPath();c.fillStyle='#fff8dc';c.arc(0,-s*.15,s*(.2+.06*lit),0,7);c.fill();
  for(let i=0;i<9;i++){const a=Math.PI*(.95+i*.1375);c.beginPath();c.moveTo(Math.cos(a)*s*1.05,-s*.15+Math.sin(a)*s*1.05);const q=1.05+.3*lit;c.lineTo(Math.cos(a)*s*q,-s*.15+Math.sin(a)*s*q);c.stroke()}c.restore()}

export function chat(c,t,w,h){
  win(c,w,h,MINT);c.save();rr(c,10,66,w-20,h-80,24);c.clip();
  const msgs=[[1,2],[0,4],[1,1],[0,5],[1,2],[0,3],[1,1],[0,4]],B=w*.036,gap=B*2.0;let y=110;const ys=msgs.map(m=>{const v=y;y+=m[1]*gap+B*4.2;return v});
  const cyc=1.05,cur=t/cyc,end=clamp(Math.floor(cur),0,7);let bottom=ys[end]+msgs[end][1]*gap+B*4;
  const prev=end?ys[end-1]+msgs[end-1][1]*gap+B*4:0,sc=Math.max(0,lerp(prev,bottom,outExpo(cur-Math.floor(cur)))-(h-150));
  c.translate(0,-sc);
  msgs.forEach(([me,n],i)=>{const k=cur-i;if(k<0)return;const a=back(k*4),bw=w*.68,bh=n*gap+B*1.7,x=me?w-bw-46:92;
    c.save();c.globalAlpha=clamp(k*6);c.translate(me?x+bw:x,ys[i]+bh);c.scale(a,a);c.translate(-(me?x+bw:x),-ys[i]-bh);
    c.fillStyle=me?'rgba(56,140,255,.42)':'rgba(45,240,184,.17)';rr(c,x,ys[i],bw,bh,34);c.fill();c.lineWidth=2;c.strokeStyle=me?'rgba(120,190,255,.6)':'rgba(45,240,184,.6)';c.stroke();
    if(!me){disc(c,58,ys[i]+26,19,'rgba(45,240,184,.35)');disc(c,58,ys[i]+26,11,MINT)}
    if(!me&&k<.3)for(let d=0;d<3;d++)disc(c,x+50+d*36,ys[i]+B*1.7+Math.sin(t*14-d)*7,10,MINT);
    else for(let l=0;l<n;l++){const f=me?1:clamp((k-.3)*n*1.6-l);bar(c,x+34,ys[i]+B*1.1+l*gap,(bw-68)*(l==n-1?.55:.8+.2*hash(i*9+l))*f,B,me?'#d6e8ff':(l%3==1?'#a9ffe5':'#e8fff8'))}
    c.restore()});c.restore();
}
export function doc(c,t,w,h){
  win(c,w,h,CYAN);const B=w*.03;bar(c,56,112,w*.5*outExpo(t*1.5),B*1.8,'#fff');bar(c,56,112+B*2.8,w*.3*outExpo(t*1.5-.3),B,CYAN,.8);
  const scan=(t*.33%1)*1.15;let y=112+B*7,i=0;
  while(y<h-70){const f=clamp(t*7-i*.6),u=(y-100)/(h-160),near=Math.exp(-Math.pow((u-scan)*16,2));
    if(i%6!=5){if(near>.1&&i%3!=0){c.fillStyle=`rgba(255,220,90,${near*.55})`;c.fillRect(48,y-B*.45,w*.62,B*1.9)}bar(c,56,y,(w-112)*(i%6==4?.45:.82+.18*hash(i))*f,B,near>.3?'#ffffff':'#8fb4d4',.55+.45*near)}y+=B*1.95;i++}
  const sy=100+scan*(h-160);const g=c.createLinearGradient(0,sy-90,0,sy);g.addColorStop(0,'rgba(56,200,255,0)');g.addColorStop(1,'rgba(56,200,255,.35)');c.fillStyle=g;c.fillRect(12,sy-90,w-24,90);c.fillStyle='#bff0ff';c.fillRect(12,sy,w-24,4);
}
let art; function artwork(){ if(art)return art;art=document.createElement('canvas');art.width=art.height=512;const c=art.getContext('2d');
  let g=c.createLinearGradient(0,0,0,400);g.addColorStop(0,'#1b1250');g.addColorStop(.45,'#a02d8c');g.addColorStop(.8,'#ff8a4c');g.addColorStop(1,'#ffe09a');c.fillStyle=g;c.fillRect(0,0,512,512);
  for(let i=0;i<70;i++)disc(c,hash(i)*512,hash(i+90)*190,hash(i+7)*1.8+.4,'#fff');
  g=c.createRadialGradient(300,255,10,300,255,170);g.addColorStop(0,'#fff6d0');g.addColorStop(.32,'#ffe08a');g.addColorStop(.36,'rgba(255,190,90,.5)');g.addColorStop(1,'rgba(255,150,80,0)');c.fillStyle=g;c.fillRect(0,0,512,512);
  [['#7a2f86',300,80,.012],['#48206a',345,65,.018],['#201043',395,52,.026]].forEach(([col,y,a,f],k)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,512);for(let x=0;x<=512;x+=4)c.lineTo(x,y-a*Math.abs(Math.sin(x*f+k*2))-a*.3*Math.abs(Math.sin(x*f*2.7+k)));c.lineTo(512,512);c.fill()});
  g=c.createLinearGradient(0,420,0,512);g.addColorStop(0,'#ff9e63');g.addColorStop(1,'#321459');c.fillStyle=g;c.fillRect(0,430,512,82);c.fillStyle='rgba(255,240,190,.6)';for(let i=0;i<16;i++)c.fillRect(270+hash(i)*70-hash(i+3)*30,434+i*5,50-i*2,2);return art}
let tiny;
export function image(c,t,w,h){
  win(c,w,h,'#ff7ad9');const a=artwork(),x=34,y=84,W=w-68,H=h-190,k=(t*.42)%1.35;
  const res=[6,12,24,48,96,512],lv=Math.min(5,Math.floor(clamp(k)*6)),n=res[lv];tiny??=document.createElement('canvas');tiny.width=tiny.height=n;tiny.getContext('2d').drawImage(a,0,0,n,n);
  c.save();rr(c,x,y,W,H,22);c.clip();c.imageSmoothingEnabled=lv==5;const crop=n*(1-W/H)/2;W<H?c.drawImage(tiny,crop,0,n-2*crop,n,x,y,W,H):c.drawImage(tiny,x,y,W,H);
  if(lv<5)for(let i=0;i<220*(1-k);i++){const q=hash(i+Math.floor(t*15)*3.3);c.fillStyle=`hsla(${q*360},90%,70%,.5)`;c.fillRect(x+hash(i*1.7+t)*W,y+hash(i*2.9+t)*H,12,12)}
  c.imageSmoothingEnabled=true;c.restore();bar(c,x,h-76,W,16,'#ffffff',.14);bar(c,x,h-76,W*clamp(k),16,'#ff7ad9');
}
export function chart(c,t,w,h){
  win(c,w,h,CYAN);const x0=60,yb=h*.66,H=h*.46;c.strokeStyle='rgba(255,255,255,.1)';c.lineWidth=2;for(let i=0;i<5;i++){c.beginPath();c.moveTo(x0,yb-H*i/4.4);c.lineTo(w-50,yb-H*i/4.4);c.stroke()}
  const n=7,bw=(w-130)/n,pts=[];for(let i=0;i<n;i++){const v=(.25+.1*i+.14*Math.sin(t*2.2+i*1.9))*back(t*1.6-i*.12),X=x0+10+i*bw,hh=Math.max(2,H*v);const g=c.createLinearGradient(0,yb-hh,0,yb);g.addColorStop(0,i%2?MINT:CYAN);g.addColorStop(1,'rgba(20,80,120,.3)');c.fillStyle=g;rr(c,X,yb-hh,bw*.62,hh,10);c.fill();pts.push([X+bw*.31,yb-hh-26-12*Math.sin(t*3+i)])}
  c.strokeStyle='#ffd76a';c.lineWidth=7;c.lineJoin='round';c.beginPath();const m=clamp(t*1.4-.5)*(n-1);pts.forEach((p,i)=>{if(i<=m)i?c.lineTo(...p):c.moveTo(...p)});c.stroke();pts.forEach((p,i)=>i<=m&&disc(c,...p,10,'#fff3c4'));
  const cy=h*.83,r=h*.095;let a=-1.57+t*.5;[[.42,MINT],[.33,CYAN],[.25,'#c58bff']].forEach(([f,col])=>{c.strokeStyle=col;c.lineWidth=r*.42;c.beginPath();const e=a+f*6.283*outExpo(t);c.arc(x0+r+12,cy,r,a+.05,e-.05);c.stroke();a=e});
  for(let i=0;i<3;i++){disc(c,x0+r*2.7+20,cy-r*.75+i*r*.75,10,[MINT,CYAN,'#c58bff'][i]);bar(c,x0+r*3.1+20,cy-r*.75+i*r*.75-8,(w*.4)*(.6+.4*hash(i+3))*outExpo(t*1.3-i*.2),16,'#cfe4f5')}
}
export function idea(c,t,w,h){
  win(c,w,h,'#ffd76a');const cx=w/2,cy=h*.5,R=w*.36;const cols=[MINT,CYAN,'#ff7ad9','#c58bff',AMBER,'#8fff9a'];
  for(let i=0;i<6;i++){const k=back(t*2-.4-i*.22),a=i*1.047+.5+Math.sin(t*.8+i)*.07,x=cx+Math.cos(a)*R*k,y=cy+Math.sin(a)*R*1.12*k;if(k<=0)continue;c.strokeStyle=cols[i];c.lineWidth=5;c.globalAlpha=.75;c.beginPath();c.moveTo(cx,cy);c.quadraticCurveTo(cx+Math.cos(a+.5)*R*.6,cy+Math.sin(a+.5)*R*.6,x,y);c.stroke();c.globalAlpha=1;
    const q=(t*.9+i*.17)%1;disc(c,lerp(cx,x,q),lerp(cy,y,q),6,'#fff');c.fillStyle='rgba(10,18,32,.95)';rr(c,x-w*.105,y-w*.065,w*.21,w*.13,20);c.fill();c.lineWidth=4;c.stroke();disc(c,x-w*.058,y,13,cols[i]);bar(c,x-w*.02,y-14,w*.1,10,'#eef');bar(c,x-w*.02,y+6,w*.06,10,'#9ab')}
  disc(c,cx,cy,w*.15,'#141a28');bulb(c,cx,cy-6,w*.085,.65+.35*Math.sin(t*4));
}
export function snippet(c,t,w,h){
  win(c,w,h,'#c9a2ff');const B=w*.028,n=Math.floor((h-130)/(B*2.3));for(let i=0;i<n;i++){const k=clamp(t*4-i*.8);bar(c,40,110+i*B*2.3-4,16,8,'#51607a');const x=codeLine(c,86,110+i*B*2.3,w-140,B,i+31,k);if(k>0&&k<1){c.fillStyle='#fff';c.fillRect(x,110+i*B*2.3-B*.9,5,B*1.8)}}
}
export function tree(c,t,w,h,big=1){
  win(c,w,h,CORAL,.93);const R=h/(big*17),rows=[[0,1],[1,1],[2,0],[2,0],[1,1],[2,0],[2,0],[2,0],[0,1],[1,0],[1,0],[0,1],[1,1],[2,0],[2,0],[1,0]];
  const sel=[2,3,6,9,13,5,10,14,2,7][Math.floor(t*1.6)%10],psel=[2,3,6,9,13,5,10,14,2,7][Math.max(0,Math.floor(t*1.6)-1)%10],yy=lerp(psel,sel,inOut((t*1.6%1)*2.5));
  c.save();rr(c,10,66,w-20,h-80,20);c.clip();let add=0;const top=66+R;
  const news=[[7,2.2],[14,3.7]];
  c.fillStyle='rgba(255,125,74,.24)';rr(c,20,top+yy*R-R*.45,w-40,R*.9,12);c.fill();c.fillStyle=CORAL;c.fillRect(20,top+yy*R-R*.36,6,R*.72);
  rows.forEach(([d,f],i)=>{const ap=clamp(t*9-i*.5),nw=news.find(q=>q[0]==i),k=nw?back((t-nw[1])*2.5):1;if(k<=0||ap<=0)return;const y=top+i*R,x=38+d*R*.85;c.save();c.globalAlpha=ap;c.translate(-(1-ap)*60,0);
    if(nw){c.translate(x,y);c.scale(k,k);c.translate(-x,-y);c.fillStyle=`rgba(70,240,130,${.15+.4*Math.exp(-(t-nw[1])*1.5)})`;rr(c,x-8,y-R*.44,w-x-24,R*.88,10);c.fill()}
    f?folder(c,x,y,R*.62,'#e9a052'):file(c,x+4,y,R*.56,nw?'#5dff9d':['#7fd4ff','#c9a2ff','#ffd27a'][i%3]);
    bar(c,x+R*.85,y-R*.12,Math.min(w-x-R*2.1,R*(1.8+hash(i)*2.6)),R*.24,i==sel?'#fff':nw?'#a8ffc9':'#aeb9ca');if(nw){c.strokeStyle='#5dff9d';c.lineWidth=R*.1;const X=w-52;c.beginPath();c.moveTo(X-R*.18,y);c.lineTo(X+R*.18,y);c.moveTo(X,y-R*.18);c.lineTo(X,y+R*.18);c.stroke()}c.restore()});c.restore();
}
// editor cycle: agent types, finds a red line, removes it, writes the green replacement
export const CYC=2.4,ERR=[6,11,4,9];
export function editor(c,t,w,h,rows=17){
  win(c,w,h,CORAL,.95);const top=h*.115,R=(h-top-20)/rows,B=R*.4,cy=Math.floor(t/CYC),u=(t/CYC)%1,e=ERR[cy%4];
  for(let i=0;i<4;i++){const act=i==cy%4;c.fillStyle=act?'rgba(255,125,74,.28)':'rgba(255,255,255,.05)';rr(c,150+i*w*.19,20,w*.175,h*.05,12);c.fill();file(c,166+i*w*.19,20+h*.025,h*.028,act?CORAL:'#71809a');bar(c,166+i*w*.19+h*.032,20+h*.019,w*.09,h*.012,act?'#fff':'#71809a')}
  c.fillStyle='rgba(255,255,255,.03)';c.fillRect(12,top-R*.6,w*.075,h);
  c.save();c.beginPath();c.rect(8,top-R*.7,w-16,h);c.clip();const sc=cy?(1-inOut(u/.2))*5*R:0;
  for(let i=sc>0?-5:0;i<rows;i++){const y=top+i*R+sc,x=w*.115,W=w*.72;bar(c,w*.035,y-B*.22,w*.026,B*.44,'#56657e');
    const ab=i+cy*5,s=ab+3+([0,1,2,3,4,5,6,7,8,9,10,11].some(q=>q<cy&&ERR[q%4]+q*5==ab)?40:0);
    if(i==e){ if(u<.42){const f=.5+.5*Math.sin(t*16);c.fillStyle=`rgba(255,50,70,${.22+.16*f})`;c.fillRect(12,y-R*.48,w-24,R*.96);cross(c,w*.09,y,B*1.1,'#ff4d62');const k=1-lin(.3,.42,u);codeLine(c,x,y,W,B,s,k,'#ff7d8b');
        c.strokeStyle='#ff4d62';c.lineWidth=4;c.beginPath();for(let q=0;q<W*.45*k;q+=6)c.lineTo(x+q,y+B*.95+Math.sin(q*.35)*4);c.stroke()}
      else{const k=lin(.45,.78,u);c.fillStyle=`rgba(50,230,120,${.2+.3*Math.exp(-Math.max(0,u-.78)*9)*(u>.78?1:0)})`;c.fillRect(12,y-R*.48,w-24,R*.96);const X=codeLine(c,x,y,W,B,s+40,k,k<1?'#9dffc4':undefined);if(k<1){c.fillStyle='#fff';c.fillRect(X,y-B,6,B*2)}else check(c,w*.09,y,B*1.1,'#5dff9d',lin(.78,.86,u))}}
    else{const typing=cy==0?clamp(t*9-i*.7):1;codeLine(c,x,y,W,B,s,typing)}
    bar(c,w*.9+hash(s)*10,top+i*R*.5,w*.03+w*.035*hash(s+2),3.5,i==e?(u<.42?'#ff4d62':'#5dff9d'):'#62718c',.8)}
  c.restore();c.fillStyle='rgba(255,255,255,.05)';rr(c,w*.89,top-10,w*.09,R*rows*.3,6);c.fill();
}
export function terminal(c,t,w,h){
  win(c,w,h,AMBER,.95);const R=h*.088,n=Math.floor((h-90)/R),sp=3.6,tot=Math.floor(t*sp),st=Math.max(0,tot-n+2);c.save();rr(c,10,66,w-20,h-78,20);c.clip();
  for(let i=st;i<=tot;i++){const y=66+R*.8+(i-st)*R,m=i%8,k=clamp(t*sp-i),x=40,B=R*.34;
    if(m==0){c.fillStyle=CORAL;c.beginPath();c.moveTo(x,y-B*.8);c.lineTo(x+B*1.2,y);c.lineTo(x,y+B*.8);c.fill();const X=codeLine(c,x+B*2.4,y,w*.7,B,i+0,k,'#fff');if(i==tot){c.fillStyle=CORAL;c.fillRect(X+6,y-B*.9,B*.9,B*1.8)}}
    else if(m==3){const p=clamp((t*sp-i)/2.5);bar(c,x,y-B/2,w*.72,B,'#fff',.12);bar(c,x,y-B/2,w*.72*p,B,p<1?AMBER:'#5dff9d')}
    else{const bad=i<12&&(m==2||m==4);(bad?cross:check)(c,x+B*.7,y,B*1.05,bad?'#ff4d62':'#5dff9d');bar(c,x+B*2.4,y-B/2,w*(.25+.35*hash(i))*k,B,bad?'#ff98a4':'#a5b4c8');bar(c,w*.8,y-B/2,w*.1*k,B,'#566780')}}
  c.restore();
}
export function plan(c,t,w,h){
  win(c,w,h,MINT);bulb(c,w/2,h*.175,w*.075,.6+.4*Math.sin(t*4));const N=[[.5,.36],[.27,.51],[.73,.51],[.27,.67],[.73,.67],[.5,.84]],E=[[0,1],[0,2],[1,3],[2,4],[3,5],[4,5]],W=w*.36,H=h*.095;
  E.forEach(([a,b],i)=>{const k=clamp(t*2.2-1-i*.35);if(!k)return;const A=[N[a][0]*w,N[a][1]*h+H/2],Bq=[N[b][0]*w,N[b][1]*h-H/2];c.strokeStyle=MINT;c.lineWidth=6;c.save();c.setLineDash([16,12]);c.lineDashOffset=-t*60;c.beginPath();c.moveTo(...A);c.lineTo(lerp(A[0],Bq[0],k),lerp(A[1],Bq[1],k));c.stroke();c.restore()});
  N.forEach(([x,y],i)=>{const k=back(t*2.2-.4-i*.4);if(k<=0)return;const d=clamp(t*1.2-2.6-i*.5);c.save();c.translate(x*w,y*h);c.scale(k,k);c.fillStyle=d?'rgba(20,95,75,.95)':'rgba(14,38,52,.95)';rr(c,-W/2,-H/2,W,H,22);c.fill();c.lineWidth=4;c.strokeStyle=d?MINT:'#5aa6c4';c.stroke();
    c.lineWidth=4;c.beginPath();c.arc(-W*.36,0,H*.21,0,7);c.stroke();if(d)check(c,-W*.36,0,H*.27,'#fff',d);bar(c,-W*.2,-H*.22,W*.58*(.6+.4*hash(i)),H*.15,'#effff9');bar(c,-W*.2,H*.08,W*.4,H*.13,'#7fb9ac');c.restore()});
}
export function app(c,t,w,h){
  c.clearRect(0,0,w,h);const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#12323c');g.addColorStop(.5,'#1a1c38');g.addColorStop(1,'#4a2323');rr(c,6,6,w-12,h-12,70);c.fillStyle=g;c.fill();c.lineWidth=9;c.strokeStyle='#e8f4ff';c.stroke();bar(c,w*.36,28,w*.28,26,'#05070c');
  const it=(i)=>outExpo(t*1.8-i*.25);c.save();c.translate(0,0);
  disc(c,78,130,32*it(0),MINT);bar(c,128,112,w*.4*it(0),18,'#fff');bar(c,128,142,w*.25*it(0),13,'#8fa3b8');
  const a=artwork();c.save();rr(c,42,192,(w-84),h*.25*it(1),30);c.clip();c.drawImage(a,0,130-20*Math.sin(t),512,240,42,192,w-84,h*.25);c.restore();
  let y=192+h*.25+34;for(let i=0;i<2;i++){c.fillStyle=i?'rgba(255,125,74,.3)':'rgba(45,240,184,.26)';const ww=(w-108)/2;rr(c,42+i*(ww+24),y,ww*it(2+i*.6),h*.15,26);c.fill();c.strokeStyle=i?CORAL:MINT;c.lineWidth=7;c.beginPath();for(let q=0;q<=20;q++)q/20<=it(3)&&c.lineTo(42+i*(ww+24)+20+q*(ww-40)/20,y+h*.08-Math.sin(q*.5+t*3+i*2)*18-q*1.3);c.stroke()}
  y+=h*.15+36;for(let i=0;i<3;i++){const k=it(4+i);c.fillStyle='rgba(255,255,255,.09)';rr(c,42,y+i*h*.088,(w-84)*k,h*.072,22);c.fill();if(k>.5){disc(c,86,y+i*h*.088+h*.036,20,[MINT,AMBER,'#c58bff'][i]);bar(c,126,y+i*h*.088+h*.02,w*.4*k,13,'#fff');bar(c,126,y+i*h*.088+h*.042,w*.27*k,10,'#90a4ba');check(c,w-90,y+i*h*.088+h*.036,20,'#5dff9d',clamp(t*1.6-3-i*.3))}}
  c.restore();const bx=w*.2,bw=w*.6*it(7);const gg=c.createLinearGradient(bx,0,bx+w*.6,0);gg.addColorStop(0,MINT);gg.addColorStop(1,CORAL);c.fillStyle=gg;rr(c,w/2-bw/2,h-120,bw,62,31);c.fill();
}
