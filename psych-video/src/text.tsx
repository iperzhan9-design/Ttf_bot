import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp} from './fx';
import '@fontsource/montserrat/800.css';
import '@fontsource/montserrat/900.css';

export const FONT = 'Montserrat, sans-serif';

type SubProps = {text: string; dur: number; size?: number; accent?: string; speak?: number; instant?: boolean};

/** Bottom subtitle: words flip up one by one and the current word is highlighted. */
export const Sub: React.FC<SubProps> = ({text, dur, size = 76, accent = '#FFD60A', speak = 0.6, instant = false}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = text.split(' ');
  const total = words.reduce((a, w) => a + w.length + 2, 0);
  let acc = 0;
  const times = words.map((w) => {
    const at = (acc / total) * dur * speak;
    acc += w.length + 2;
    return at;
  });
  const active = times.filter((t) => f >= t).length - 1;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 390, opacity: interpolate(f, [dur - 4, dur], [1, 0], clamp)}}>
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22, rowGap: 10, width: 920, perspective: 900, fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.12}}>
        {words.map((w, i) => {
          const s = spring({frame: f - (instant ? i * 1.5 - 6 : times[i] - 2), fps, config: {damping: 14, mass: 0.6, stiffness: 160}});
          const on = i === active;
          return (
            <span key={i} style={{display: 'inline-block', padding: '0 10px', borderRadius: 16, color: on ? '#101014' : '#fff', background: on ? accent : 'transparent', opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * 70}px) rotateX(${(1 - s) * -80}deg) scale(${on ? 1.06 : 1})`, textShadow: on ? 'none' : '0 4px 0 rgba(0,0,0,.55), 0 0 30px rgba(0,0,0,.9)'}}>
              {w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
