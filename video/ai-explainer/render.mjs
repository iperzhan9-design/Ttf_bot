// node render.mjs            full render -> out/video.mp4
// node render.mjs 0.4 2 7.5  stills at those times -> out/still_*.jpg
import {spawn,execFileSync} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=path.dirname(new URL(import.meta.url).pathname),out=dir+'/out',fr=out+'/frames';fs.mkdirSync(fr,{recursive:true});
const FPS=30,N=1500,stills=process.argv.slice(2).map(Number);
const open=async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:540,height:960}});p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall/.test(m.text())&&console.log(m.text().slice(0,1500)));p.on('pageerror',e=>console.log('PAGEERR',e.stack));p.setDefaultTimeout(0);await p.goto('file://'+dir+'/dist/index.html#render');await p.waitForFunction('window.seek');return[b,p]};
const shot=(p,t,q)=>p.evaluate(([t,q])=>{seek(t);return grab(q)},[t,q]);
if(stills.length){const[b,p]=await open();for(const t of stills){const s=Date.now();fs.writeFileSync(`${out}/still_${t.toFixed(2).padStart(5,'0')}.jpg`,Buffer.from(await shot(p,t,.9),'base64'));console.log(t,Date.now()-s,'ms')}await b.close()}
else{
  const todo=[...Array(N).keys()].filter(i=>!fs.existsSync(`${fr}/${String(i).padStart(4,'0')}.jpg`)).reverse();let done=0;
  await Promise.all([0,1,2,3].map(async()=>{const[b,p]=await open();while(todo.length){const i=todo.pop(),f=`${fr}/${String(i).padStart(4,'0')}.jpg`;fs.writeFileSync(f+'.tmp',Buffer.from(await shot(p,i/FPS,.96),'base64'));fs.renameSync(f+'.tmp',f);if(++done%50==0)console.log(done,new Date().toISOString())}await b.close()}));
  const[b,p]=await open();fs.writeFileSync(out+'/audio.pcm',Buffer.from(await p.evaluate(()=>renderAudio()),'base64'));await b.close();
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',''+FPS,'-i',fr+'/%04d.jpg','-f','s16le','-ar','48000','-ac','2','-i',out+'/audio.pcm','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','medium','-crf','21','-maxrate','7M','-bufsize','14M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-af','loudnorm=I=-15:TP=-1.5:LRA=14','-ar','48000','-c:a','aac','-b:a','256k','-t','50','-movflags','+faststart',out+'/video.mp4'],{stdio:'inherit'});console.log('done')}
