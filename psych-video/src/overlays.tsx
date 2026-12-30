import React from 'react';
import {AbsoluteFill, interpolate, OffthreadVideo, random, staticFile, useCurrentFrame} from 'remotion';
import {clamp, ramp, usePop} from './fx';
import {FONT} from './text';

/** A criticism thrown onto the screen as a tilted 3D card; older cards stay and fade. */
export const CritCard: React.FC<{text: string; i: number}> = ({text, i}) => {
  const f = useCurrentFrame();
  const s = usePop(0, 11);
  const x = [-90, 100, -40][i];
  return (
    <div style={{position: 'absolute', left: 540 + x - 370, top: 190 + i * 150, width: 740, perspective: 1000}}>
      <div style={{transform: `translateZ(${(1 - s) * 500}px) rotateY(${[18, -20, 12][i] + Math.sin(f / 20 + i) * 4}deg) rotateZ(${[-3, 3, -2][i]}deg)`, opacity: Math.min(1, s * 2) * ramp(f, 50, 80, 1, 0.6), background: 'linear-gradient(135deg, rgba(150,12,24,.94), rgba(50,4,12,.94))', border: '3px solid rgba(255,90,90,.85)', borderRadius: 28, padding: '24px 30px', color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 40, textAlign: 'center', boxShadow: '0 30px 60px rgba(0,0,0,.6), 0 0 45px rgba(255,30,50,.4)'}}>
        «{text}»
      </div>
    </div>
  );
};

/** Floating "memory screen" replaying the critic inside the dark room. */
export const Memory: React.FC<{clip: string; side: number; dur: number}> = ({clip, side, dur}) => {
  const f = useCurrentFrame();
  const s = usePop(6, 16);
  return (
    <AbsoluteFill style={{perspective: 1200}}>
      <div style={{position: 'absolute', top: 190 + Math.sin(f / 17) * 18, left: side < 0 ? 60 : 640, width: 380, height: 520, borderRadius: 30, overflow: 'hidden', opacity: s * 0.85 * ramp(f, dur - 10, dur, 1, 0), transform: `rotateY(${-side * 28}deg) rotateZ(${side * 4}deg) scale(${0.6 + s * 0.4 + f * 0.001})`, boxShadow: '0 0 70px rgba(255,30,60,.55)', border: '2px solid rgba(255,80,100,.7)'}}>
        <OffthreadVideo muted src={staticFile(`footage/${clip}.mp4`)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) contrast(1.4) brightness(.8)', transform: `translateX(${random(`m${Math.floor(f / 3)}`) > 0.85 ? 18 : 0}px)`}} />
        <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.35) 0 3px, transparent 3px 7px)'}} />
      </div>
    </AbsoluteFill>
  );
};

/** Echoes of the criticism drifting out of the dark. */
export const Echoes: React.FC = () => {
  const f = useCurrentFrame();
  const words = ['қолыңнан келмейді', 'дұрыс емес', 'басқалар жақсы', 'тағы да қате', 'сен әлсізсің', 'ұят емес пе?'];
  return (
    <AbsoluteFill style={{fontFamily: FONT, fontWeight: 800}}>
      {new Array(12).fill(0).map((_, i) => {
        const t = (f + i * 17) % 100;
        return (
          <div key={i} style={{position: 'absolute', whiteSpace: 'nowrap', left: 40 + random(`ex${i}`) * 640, top: 150 + random(`ey${i}`) * 850, fontSize: 30 + random(`es${i}`) * 26, color: '#ff6b7a', opacity: interpolate(t, [0, 25, 70, 100], [0, 0.5, 0.35, 0], clamp), transform: `scale(${0.7 + t / 120})`, filter: `blur(${1 + Math.abs(50 - t) / 18}px)`}}>
            {words[i % words.length]}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Extruded 3D number that slams in at the centre, then docks at the top. */
export const BigNumber: React.FC<{n: number}> = ({n}) => {
  const f = useCurrentFrame();
  const s = usePop(0, 10);
  const dock = usePop(22, 18);
  const depth = new Array(18).fill(0).map((_, i) => `${i * 1.6}px ${i * 1.6}px 0 rgb(${150 - i * 6},${12},${28})`).join(',');
  return (
    <AbsoluteFill style={{perspective: 1100, fontFamily: FONT, fontWeight: 900}}>
      <AbsoluteFill style={{background: '#000', opacity: (1 - dock) * 0.55}} />
      <div style={{position: 'absolute', left: 0, width: 1080, top: interpolate(dock, [0, 1], [560, 140]), textAlign: 'center', transform: `scale(${interpolate(dock, [0, 1], [1, 0.42])})`, transformOrigin: '50% 0'}}>
        <div style={{fontSize: 560, lineHeight: 1, color: '#fff', textShadow: depth, transform: `rotateY(${(1 - s) * 140 + Math.sin(f / 18) * 14}deg) rotateX(${(1 - s) * -50}deg) scale(${0.2 + s * 0.8})`}}>{n}</div>
      </div>
      <div style={{position: 'absolute', top: 450, width: '100%', display: 'flex', justifyContent: 'center', gap: 18, opacity: dock}}>
        {[1, 2, 3].map((i) => (
          <div key={i} style={{width: i === n ? 110 : 56, height: 14, borderRadius: 8, background: i <= n ? '#ff2d4a' : 'rgba(255,255,255,.3)'}} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const WarningTitle: React.FC = () => {
  const s = usePop(0);
  const f = useCurrentFrame();
  return (
    <div style={{position: 'absolute', top: 320, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 92, color: '#ff2d4a', opacity: s * ramp(f, 18, 24, 1, 0), transform: `scale(${2 - s})`, textShadow: '0 0 40px rgba(0,0,0,.9)'}}>
      3 ҚАУІПТІ БЕЛГІ
    </div>
  );
};

/** Darkness-to-light burst with rotating rays. */
export const Burst: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen'}}>
      <AbsoluteFill style={{background: `conic-gradient(from ${f * 0.35}deg at 50% 12%, ${new Array(14).fill('transparent 0deg, rgba(255,205,110,.28) 9deg, transparent 20deg').map((s, i) => s.replace(/(\d+)deg/g, (_: string, d: string) => `${i * 25.7 + Number(d)}deg`)).join(',')})`, opacity: ramp(f, 0, 30)}} />
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, rgba(255,245,215,1), rgba(255,190,90,.6) 35%, transparent 70%)', opacity: interpolate(f, [0, 5, 45], [0, 1, 0.12], clamp), transform: `scale(${ramp(f, 0, 30, 0.3, 1.8)})`}} />
    </AbsoluteFill>
  );
};

/** Closing comment and share prompt. */
export const Cta: React.FC = () => {
  const s = usePop(0);
  const f = useCurrentFrame();
  const chip = (text: string, bg: string, color: string, d: number) => (
    <div style={{background: bg, color, borderRadius: 60, padding: '26px 44px', fontSize: 37, boxShadow: '0 18px 40px rgba(0,0,0,.45)', transform: `scale(${1 + Math.sin((f - d) / 5) * 0.025})`}}>{text}</div>
  );
  return (
    <div style={{position: 'absolute', top: 190, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, fontFamily: FONT, fontWeight: 900, opacity: s, transform: `translateY(${(1 - s) * -120}px)`}}>
      {chip('Сізге бұл таныс па? Пікірге жазыңыз 👇', '#fff', '#14141a', 0)}
      {chip('Досыңызға жіберіңіз ↗', '#ff2d4a', '#fff', 6)}
    </div>
  );
};
