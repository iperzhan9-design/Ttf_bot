// Sound effects only, all synthesised: whooshes, impacts, UI blips, key clicks, electrical hum. No music.
import {hash} from './util.js';
export function soundtrack(c,dest,off=0){
  const sr=c.sampleRate,nb=c.createBuffer(1,sr*4,sr),nd=nb.getChannelData(0);let sd=12345;const rnd=()=>{sd=(sd*1103515245+12345)&0x7fffffff;return sd/0x3fffffff-1};for(let i=0;i<nd.length;i++)nd[i]=rnd();
  const ir=c.createBuffer(2,sr*3,sr);for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=rnd()*Math.pow(1-i/d.length,3.5)}
  const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=5;comp.attack.value=.003;comp.release.value=.2;const master=c.createGain();master.gain.value=.85;master.connect(comp);const out=c.createGain();out.gain.value=.8;comp.connect(out);out.connect(dest);
  const rev=c.createConvolver();rev.buffer=ir;const rg=c.createGain();rg.gain.value=.5;rev.connect(rg);rg.connect(master);
  const bus=(pan=0,wet=.25)=>{const g=c.createGain(),p=c.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(master);const w=c.createGain();w.gain.value=wet;p.connect(w);w.connect(rev);return g};
  const noise=(t,d,type,f0,f1,q,vol,{pan=0,wet=.25,at=.5,pan1}={})=>{t+=off;const s=c.createBufferSource();s.buffer=nb;s.loop=true;const f=c.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d*at);f.frequency.exponentialRampToValueAtTime(Math.max(40,f0*.6),t+d);const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+d*at);g.gain.exponentialRampToValueAtTime(.0001,t+d);
    const b=c.createStereoPanner();b.pan.setValueAtTime(pan,t);if(pan1!=null)b.pan.linearRampToValueAtTime(pan1,t+d);s.connect(f);f.connect(g);g.connect(b);b.connect(bus(0,wet));s.start(t,(t*1.37)%3);s.stop(t+d+.05)};
  const osc=(t,d,type,f0,f1,vol,{pan=0,wet=.25,a=.004}={})=>{t+=off;const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(bus(pan,wet));o.start(t);o.stop(t+d+.02)};
  const whoosh=(end,d,v=.5,p=0,p1=0)=>{v*=1.9;const s=Math.max(0,end-d*.75);noise(s,d,'bandpass',180,2600,1.1,v,{at:.75,pan:p,pan1:p1});noise(s,d,'lowpass',90,700,.8,v*.9,{at:.75})};
  const boom=(t,v=1)=>{v*=.42;osc(t,1.9,'sine',95,27,v*.95,{wet:.35});osc(t,.35,'triangle',210,45,v*.5);noise(t,.5,'lowpass',3200,2000,.6,v*.55,{at:.015,wet:.6});noise(t,2.6,'lowpass',260,160,.7,v*.3,{at:.03,wet:.6})};
  const blip=(t,f,v=.07,p=0)=>{v*=2.3;osc(t,.09,'sine',f,f*1.45,v,{pan:p,wet:.5});osc(t+.035,.07,'triangle',f*2,f*2.02,v*.4,{pan:p,wet:.5})};
  const keyc=(t,v,p)=>{v*=2.6;noise(t,.03,'bandpass',2600+hash(t*91)*2200,3000,2.2,v,{at:.06,pan:p,wet:.06});noise(t+.004,.05,'lowpass',420,300,1,v*.9,{at:.05,pan:p,wet:.05})};
  const zap=(t,d,v,p)=>{const T0=t+off,o=c.createOscillator();o.type='sawtooth';const g=c.createGain(),f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=1900;f.Q.value=.7;g.gain.setValueAtTime(0,T0);for(let i=0;i<d*30;i++){o.frequency.setValueAtTime(50+hash(i+t)*85,T0+i/30);g.gain.setValueAtTime(hash(i*3+t)>.45?v*hash(i*7+t):0,T0+i/30)}g.gain.setValueAtTime(0,T0+d);o.connect(f);f.connect(g);g.connect(bus(p,.4));o.start(T0);o.stop(T0+d+.05)};
  const err=(t,p=0)=>{osc(t,.1,'square',190,170,.1,{pan:p});osc(t+.12,.14,'square',150,130,.1,{pan:p})};
  const ok=(t,p=0)=>{osc(t,.12,'sine',1250,1500,.17,{pan:p,wet:.5});osc(t+.07,.2,'sine',2100,2300,.13,{pan:p,wet:.6})};
  // room tone: filtered noise + slow electrical throb
  {const s=c.createBufferSource();s.buffer=nb;s.loop=true;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=130;const g=c.createGain();g.gain.setValueAtTime(.0,off);g.gain.linearRampToValueAtTime(.2,off+.4);g.gain.setValueAtTime(.2,off+49);g.gain.linearRampToValueAtTime(0,off+50);s.connect(f);f.connect(g);g.connect(master);s.start(off);s.stop(off+50)}
  for(let t=1.6;t<49;t+=.8)if(Math.abs(t-43)>.9)osc(t,.32,'sine',62,46,.16,{wet:.1,a:.03});
  // 1
  noise(0,.5,'bandpass',500,5200,1,.5,{at:.55});osc(0,.36,'sawtooth',60,420,.12,{a:.2});boom(.35,.85);osc(.35,1.1,'sine',320,1500,.08,{pan:-.6,wet:.7});whoosh(.95,.7,.45,.9,.4);
  for(let i=0;i<14;i++){const q=.62+i*.055;noise(q,.05,'bandpass',900+hash(i)*2400,1500,5,.28,{at:.05,pan:.2+.6*hash(i+3)})}boom(.98,1);zap(1.75,2.65,.24,0);whoosh(2.55,1,.35,-.7,.7);boom(2.55,.55);noise(3.2,1.8,'bandpass',150,4200,.9,.65,{at:.97});osc(3.4,1.6,'sine',50,260,.25,{a:1.3});boom(5,.95);
  // 2
  for(let i=0;i<6;i++){const s=5.35+i*.17;whoosh(s+.3,.45,.18,i%2?.6:-.6,0);blip(s+.35,700+i*130,.09,i%2?.5:-.5)}for(let i=0;i<34;i++){const q=6.6+i*.175+hash(i)*.09;blip(q,900+hash(i+2)*1900,.022+.03*hash(i+7),hash(i+5)*1.6-.8)}
  [8,10.4].forEach((q,i)=>whoosh(q,1.3,.2,i?.7:-.7,i?-.7:.7));noise(7,.9,'highpass',3000,7000,.7,.05,{at:.5});for(let i=0;i<22;i++)keyc(6.2+i*.11+hash(i)*.04,.13,.3);whoosh(13,.95,.75,-.8,.8);boom(13,.75);
  // 3
  const burst=(a,b,r,v,p)=>{for(let q=a,i=0;q<b;q+=(.6+.8*hash(i+a))/r,i++)if(hash(i*1.9+a)>.13)keyc(q,v*(.7+.5*hash(i+.3)),p+hash(i)*.3-.15)};burst(13.35,20.5,11.5,.34,0);
  [12.75,15.15,17.55,19.95].forEach((s,i)=>{if(i)err(s+.1,-.2);ok(s+1.92,.25);if(i<3)osc(s+1.05,.5,'sawtooth',300,1500,.018,{pan:.2})});osc(13.8,.7,'sine',300,1100,.07,{wet:.6});blip(15.0,1500,.1,-.5);blip(16.5,1500,.1,-.5);whoosh(16.4,.8,.22,.6,0);whoosh(17.8,.8,.32,0,-.6);boom(17.75,.4);for(let i=0;i<5;i++)whoosh(18+i*.32,.4,.13,-.5,.4);noise(19.6,1.45,'bandpass',160,4400,.9,.6,{at:.96});boom(21,1);
  // 4: left answers with soft blips, right answers with keys, on the same beats
  zap(21,.8,.2,0);[21.2,22.5,24.9].forEach((s,i)=>{whoosh(s+.25,.6,.3,-.9,-.3);whoosh(s+.25,.6,.3,.9,.3);osc(s+.3,.5,'sine',120,45,.35);blip(s+.4,900+i*150,.1,-.6);blip(s+.4,900+i*150,.08,.6)});[23.8,26.3].forEach(q=>boom(q,.38));for(let i=0;i<30;i++)blip(21.9+i*.25,800+hash(i)*1400,.035,-.7);burst(21.8,29.2,9.5,.24,.65);err(23.6,.6);ok(24.5,.6);err(26,.6);ok(26.9,.6);ok(28.4,.6);ok(28.45,-.6);whoosh(27.6,1.5,.3,0,0);noise(28.9,1.15,'bandpass',160,4200,.9,.6,{at:.96});boom(30,.75);
  // 5
  whoosh(31.2,1.2,.22,-.5,.3);for(let i=0;i<6;i++)blip(31.1+i*.19,760+i*90,.085,-.5);for(let i=0;i<6;i++)ok(33.4+i*.42,-.5);burst(31,33.6,7,.15,0);for(let i=0;i<18;i++){const q=33.8+i*.18;noise(q,.35,'bandpass',500,2400,2,.13,{at:.6,pan:-.6,pan1:.6})}burst(34.4,37.3,13,.32,.45);ok(36.3,.5);whoosh(37.6,1,.5,.6,0);boom(37.6,.65);for(let i=0;i<7;i++)blip(37.8+i*.14,1000+i*70,.07,(i%3-1)*.4);ok(39,0);noise(38.95,1.1,'bandpass',160,4000,.9,.6,{at:.95});boom(40,.65);
  // 6
  for(let i=0;i<9;i++){const q=40.5+2.6*(1-Math.pow(1-i/9,1.6));whoosh(q,.6-.03*i,.2+.02*i,i%2?.9:-.9,i%2?-.9:.9)}osc(40.6,2.55,'sawtooth',38,300,.09,{a:2.3});osc(40.6,2.55,'sine',70,900,.12,{a:2.4,wet:.5});noise(41,2.18,'bandpass',200,6000,.8,.8,{at:.985});boom(43.2,2.6);osc(43.2,4.5,'sine',58,24,.6,{wet:.4});noise(43.2,5,'highpass',5200,2500,.5,.13,{at:.02,wet:.8});zap(43.25,.7,.2,0);
  for(let i=0;i<26;i++)blip(44+i*.13+hash(i)*.08,1100+hash(i+3)*1900,.03,hash(i+9)*1.8-.9);whoosh(45.6,2,.3,-.6,.6);whoosh(47.6,2.4,.24,.6,-.4);osc(48.1,1.8,'sine',62,30,.13,{a:.5,wet:.6});
}
