import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Clip, Dust, Glitch, Grade, ramp, Transition} from './fx';
import {Sub} from './text';
import {BigNumber, Burst, CritCard, Cta, Echoes, Memory, WarningTitle} from './overlays';

/** Timeline in frames (30 fps, 1500 frames = 50 s). */
const At: React.FC<{from: number; to: number; children: React.ReactNode}> = ({from, to, children}) => (
  <Sequence from={from} durationInFrames={to - from}>{children}</Sequence>
);

const EyeZoom: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <>
      <Clip name="eye" dur={48} zoom={[1, 1 + ramp(f, 0, 48) ** 3 * 3.2]} origin="39% 37%" filter="contrast(1.25) saturate(.8) brightness(.9)" />
      <Glitch name="eye" from={0} to={6} zoom={1.1} />
      <AbsoluteFill style={{background: '#000', opacity: ramp(f, 40, 48)}} />
    </>
  );
};

const Before: React.FC = () => {
  const f = useCurrentFrame();
  return <Clip name="before" dur={90} zoom={[1.3, 1.55]} origin="60% 47%" filter={`grayscale(${0.8 - ramp(f, 70, 90) * 0.3}) brightness(.95) contrast(1.2)`} />;
};

const Scenes: React.FC = () => (
  <>
    {/* 1. Mirror, 0–4 s */}
    <At from={0} to={34}>
      <Clip name="mirror_look" dur={34} zoom={[1.22, 1.42]} origin="60% 46%" filter="brightness(1.15) contrast(1.1)" kick={false} />
      <Glitch name="mirror_look" from={22} to={34} origin="60% 46%" zoom={1.35} />
    </At>
    <At from={34} to={72}>
      <Clip name="mirror_down" dur={38} zoom={[1.5, 1.8]} origin="60% 47%" tilt={-4} filter="grayscale(.75) brightness(.9) contrast(1.35)" />
      <Glitch name="mirror_down" from={0} to={10} origin="60% 47%" zoom={1.55} />
    </At>
    <At from={72} to={120}><EyeZoom /></At>

    {/* 2. Criticism, 4–12 s */}
    <At from={120} to={195}><Clip name="couple_wide" dur={75} zoom={[1.02, 1.18]} origin="50% 55%" filter="brightness(.82) contrast(1.15) saturate(.8)" /></At>
    <At from={195} to={270}><Clip name="critic" dur={75} zoom={[1.02, 1.2]} pan={[30, 0, -30, 0]} filter="brightness(.8) contrast(1.2) saturate(.85)" /></At>
    <At from={270} to={360}><Clip name="target" dur={90} zoom={[1.02, 1.3]} origin="45% 32%" filter="brightness(.78) contrast(1.2) saturate(.6)" /></At>

    {/* 3. Alone, 12–24 s */}
    <At from={360} to={450}><Clip name="sit" dur={90} zoom={[1.05, 1.25]} origin="50% 55%" filter="hue-rotate(-60deg) saturate(.45) brightness(.8) contrast(1.25)" /></At>
    <At from={450} to={540}><Clip name="cry" dur={90} zoom={[1.02, 1.22]} pan={[-20, 0, 20, 0]} filter="saturate(.5) brightness(.72) contrast(1.25)" /></At>
    <At from={540} to={630}><Clip name="corner" dur={90} zoom={[1.5, 1.1]} origin="45% 68%" tilt={5} filter="hue-rotate(-60deg) saturate(.45) brightness(.7) contrast(1.3)" /></At>
    <At from={630} to={720}><Clip name="cry_hand" dur={90} zoom={[1.3, 1.08]} filter="saturate(.3) brightness(.68) contrast(1.35)" /></At>

    {/* 4. Three warning signs, 24–38 s; each gets a second camera angle half way */}
    <At from={720} to={796}><Clip name="sign1" dur={76} zoom={[1.02, 1.12]} origin="40% 45%" filter="brightness(.72) contrast(1.2) saturate(.8)" /></At>
    <At from={796} to={860}><Sequence from={-76}><Clip name="sign1" dur={140} zoom={[1.3, 1.55]} origin="55% 45%" filter="brightness(.72) contrast(1.25) saturate(.7)" kick={false} /></Sequence></At>
    <At from={860} to={936}><Clip name="sign2" dur={76} zoom={[1.02, 1.14]} filter="brightness(.7) contrast(1.2) saturate(.75)" /></At>
    <At from={936} to={1000}><Sequence from={-76}><Clip name="sign2" dur={140} zoom={[1.32, 1.52]} origin="30% 42%" filter="brightness(.7) contrast(1.25) saturate(.65)" kick={false} /></Sequence></At>
    <At from={1000} to={1076}><Clip name="sign3" dur={76} zoom={[1.02, 1.14]} filter="brightness(.72) contrast(1.15) saturate(.75)" /></At>
    <At from={1076} to={1140}><Sequence from={-76}><Clip name="sign3" dur={140} zoom={[1.4, 1.6]} origin="28% 48%" filter="brightness(.66) contrast(1.25) saturate(.5)" kick={false} /></Sequence></At>

    {/* 5. Transformation, 38–46 s */}
    <At from={1140} to={1230}><Before /></At>
    <At from={1230} to={1305}><Clip name="after" dur={75} zoom={[1.45, 1.6]} origin="62% 45%" filter="sepia(.25) brightness(1.3) saturate(1.1)" /></At>
    <At from={1305} to={1380}><Sequence from={-75}><Clip name="after" dur={150} zoom={[1.05, 1.3]} origin="60% 46%" filter="sepia(.2) brightness(1.35) saturate(1.15)" kick={false} /></Sequence></At>

    {/* 6. Walking forward, 46–50 s */}
    <At from={1380} to={1500}><Clip name="walk" dur={120} zoom={[1.08, 1.4]} origin="52% 52%" filter="sepia(.3) brightness(1.08) saturate(1.2)" /></At>
  </>
);

const Atmosphere: React.FC = () => {
  const f = useCurrentFrame();
  const warm = f >= 1230;
  const tint = warm ? 'rgba(255,170,60,.7)' : f >= 360 && f < 720 ? 'rgba(30,60,160,.75)' : 'rgba(20,90,140,.45)';
  return (
    <>
      <Grade tint={tint} dark={warm ? 0.5 : 0.82} />
      <Dust color={warm ? '255,210,120' : '200,215,255'} speed={warm ? 1.6 : 0.7} />
    </>
  );
};

const CUTS = [34, 72, 120, 195, 270, 360, 450, 540, 630, 720, 796, 860, 936, 1000, 1076, 1140, 1305, 1380];

type Line = [number, number, string, number?, string?];
const RED = '#ff5263';
const LINES: Line[] = [
  [0, 72, 'Неге кейбір адамдардың жанында өзіңізді', 74],
  [72, 120, 'төмен сезінесіз?', 104, RED],
  [132, 195, '«Сенің қолыңнан келмейді»', 80, RED],
  [198, 270, '«Сен бәрін дұрыс істемейсің»', 80, RED],
  [274, 360, '«Басқалар сенен жақсы»', 86, RED],
  [364, 450, 'Үнемі сын естіген адам', 82],
  [450, 540, 'уақыт өте келе өзіне', 82],
  [540, 630, 'күмәндана бастайды.', 82],
  [630, 720, 'Тіпті өз пікіріне де сенуден қалады.', 76],
  [746, 860, 'Адам сіздің әрбір әрекетіңізден мін іздейді.', 70],
  [886, 1000, 'Өз ойыңызды айтсаңыз, сізді кінәлі сезіндіреді.', 70],
  [1026, 1140, 'Сізді үнемі басқалармен салыстырады.', 72],
  [1148, 1230, 'Сіз өз құндылығыңызды', 82],
  [1232, 1305, 'біреуге дәлелдеуге', 88],
  [1305, 1380, 'міндетті емессіз.', 100],
  [1384, 1500, 'Өзіңізді бағалауды ұмытпаңыз.', 86],
];

type Sfx = [string, number, number?];
const SFX: Sfx[] = [
  ['impact', 0], ['glitch', 22], ['glitch', 34], ['impact', 34, 0.7], ['riser', 75], ['impact', 120],
  ['click', 132], ['click', 198], ['impact', 198, 0.35], ['click', 274], ['impact', 274, 0.45], ['glitch', 340, 0.5],
  ['impact', 360, 0.6],
  ...[375, 405, 435, 465, 495, 525, 555, 585, 612, 638, 664, 688].map((f): Sfx => ['heartbeat', f]),
  ['glitch', 540, 0.45], ['glitch', 630, 0.45], ['riser', 675],
  ['impact', 720], ['click', 742], ['impact', 860], ['click', 882], ['impact', 1000], ['click', 1022],
  ['heartbeat', 1150, 0.8], ['heartbeat', 1176, 0.8], ['riser', 1185], ['shimmer', 1230], ['impact', 1230, 0.5],
  ['click', 1305], ['shimmer', 1380, 0.6], ['click', 1428], ['click', 1434], ['finale', 1422],
  ...CUTS.map((f): Sfx => ['whoosh', f - 6, 0.7]),
];

export const Video: React.FC = () => (
  <AbsoluteFill style={{background: '#000'}}>
    <Scenes />
    <Atmosphere />

    <At from={132} to={360}><CritCard i={0} text="Сенің қолыңнан келмейді" /></At>
    <At from={198} to={360}><CritCard i={1} text="Сен бәрін дұрыс істемейсің" /></At>
    <At from={274} to={360}><CritCard i={2} text="Басқалар сенен жақсы" /></At>

    <At from={360} to={720}><Echoes /></At>
    <At from={368} to={450}><Memory clip="critic" side={-1} dur={82} /></At>
    <At from={548} to={630}><Memory clip="couple_wide" side={1} dur={82} /></At>

    <At from={720} to={860}><BigNumber n={1} /></At>
    <At from={860} to={1000}><BigNumber n={2} /></At>
    <At from={1000} to={1140}><BigNumber n={3} /></At>
    <At from={720} to={744}><WarningTitle /></At>

    <At from={1226} to={1380}><Burst /></At>
    <At from={1422} to={1500}><Cta /></At>

    {CUTS.concat(1230).map((c, i) => (
      <At key={c} from={c - 4} to={c + 8}>
        <Transition color={c >= 1230 ? '#ffd58a' : i % 3 === 0 ? '#ff3552' : '#bcd4ff'} dir={i % 2 ? 1 : -1} />
      </At>
    ))}

    {LINES.map(([from, to, text, size, accent]) => (
      <At key={from} from={from} to={to}>
        <Sub text={text} dur={to - from} size={size} accent={accent} instant={from === 0} />
      </At>
    ))}

    {SFX.map(([name, from, volume = 1], i) => (
      <Sequence key={i} from={from}>
        <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume * 0.85} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
