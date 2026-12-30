import React from 'react';
import {AbsoluteFill, Easing, interpolate, OffthreadVideo, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const ramp = (f: number, a: number, b: number, from = 0, to = 1) => interpolate(f, [a, b], [from, to], clamp);

type ClipProps = {
  name: string;
  dur: number;
  zoom?: [number, number];
  pan?: [number, number, number, number];
  origin?: string;
  filter?: string;
  tilt?: number;
  kick?: boolean;
};

/** A footage shot with a moving camera, a punch-in on the cut and a colour grade. */
export const Clip: React.FC<ClipProps> = ({name, dur, zoom = [1.04, 1.16], pan = [0, 0, 0, 0], origin = '50% 40%', filter = '', tilt = 0, kick = true}) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, dur], [0, 1], {...clamp, easing: Easing.inOut(Easing.sin)});
  const k = kick ? ramp(f, 0, 9, 1, 0) ** 2 : 0;
  const scale = zoom[0] + (zoom[1] - zoom[0]) * p + k * 0.22;
  const x = pan[0] + (pan[2] - pan[0]) * p + Math.sin(f / 23) * 5;
  const y = pan[1] + (pan[3] - pan[1]) * p + Math.cos(f / 31) * 5;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <AbsoluteFill style={{transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${tilt * (1 - p)}deg)`, transformOrigin: origin, filter: `${filter} blur(${k * 14}px)`}}>
        <OffthreadVideo muted src={staticFile(`footage/${name}.mp4`)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** RGB split plus displaced slices of the same shot. Place above a Clip inside the same Sequence. */
export const Glitch: React.FC<{name: string; from: number; to: number; origin?: string; zoom?: number}> = ({name, from, to, origin = '50% 40%', zoom = 1.1}) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  const video = (style: React.CSSProperties) => (
    <AbsoluteFill style={style}>
      <OffthreadVideo muted src={staticFile(`footage/${name}.mp4`)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`, transformOrigin: origin}} />
    </AbsoluteFill>
  );
  const dx = (random(`dx${f}`) - 0.5) * 90;
  return (
    <AbsoluteFill>
      {video({transform: `translateX(${dx}px)`, filter: 'sepia(1) saturate(8) hue-rotate(-50deg)', mixBlendMode: 'screen', opacity: 0.6})}
      {video({transform: `translateX(${-dx}px)`, filter: 'sepia(1) saturate(8) hue-rotate(140deg)', mixBlendMode: 'screen', opacity: 0.6})}
      {new Array(6).fill(0).map((_, i) => {
        const top = random(`t${f}-${i}`) * 92;
        const h = 1 + random(`h${f}-${i}`) * 7;
        return <React.Fragment key={i}>{video({clipPath: `inset(${top}% 0 ${Math.max(0, 100 - top - h)}% 0)`, transform: `translateX(${(random(`s${f}-${i}`) - 0.5) * 260}px)`, filter: 'contrast(1.6)'})}</React.Fragment>;
      })}
    </AbsoluteFill>
  );
};

export const Dust: React.FC<{color?: string; n?: number; speed?: number}> = ({color = '255,255,255', n = 45, speed = 1}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {new Array(n).fill(0).map((_, i) => {
        const depth = random(`d${i}`);
        const s = 3 + depth * 11;
        const y = (((random(`y${i}`) * 2000 - f * (0.6 + depth * 3) * speed) % 2000) + 2000) % 2000;
        const x = random(`x${i}`) * 1080 + Math.sin(f / 30 + i) * 30 * depth;
        return <div key={i} style={{position: 'absolute', left: x, top: y - 40, width: s, height: s, borderRadius: s, background: `rgba(${color},${0.15 + depth * 0.3})`, filter: `blur(${depth > 0.7 ? 3 : 1}px)`}} />;
      })}
    </AbsoluteFill>
  );
};

export const Grade: React.FC<{tint?: string; dark?: number}> = ({tint = 'transparent', dark = 0.75}) => (
  <>
    <AbsoluteFill style={{background: tint, mixBlendMode: 'soft-light'}} />
    <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 62% at 50% 42%, transparent 35%, rgba(0,0,0,${dark}) 100%)`}} />
    <AbsoluteFill style={{background: 'linear-gradient(transparent 55%, rgba(0,0,0,0.75) 82%, rgba(0,0,0,0.55))'}} />
  </>
);

/** Flash and light streak drawn across a cut. Its Sequence starts 4 frames before the cut. */
export const Transition: React.FC<{color: string; dir: number}> = ({color, dir}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'screen'}}>
      <AbsoluteFill style={{background: color, opacity: interpolate(f, [0, 4, 11], [0, 0.55, 0], clamp)}} />
      <div style={{position: 'absolute', top: -200, height: 2320, width: 260, left: ramp(f, 0, 11, -500, 1400), transform: `scaleX(${dir}) rotate(16deg)`, background: `linear-gradient(90deg, transparent, ${color}, transparent)`, filter: 'blur(30px)'}} />
    </AbsoluteFill>
  );
};

export const usePop = (delay = 0, damping = 13) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return spring({frame: f - delay, fps, config: {damping, mass: 0.7, stiffness: 140}});
};
