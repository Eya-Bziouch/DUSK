import { memo, type ReactNode } from 'react';
import { ORIGINS, type Part } from './poses';

/** Colours for drawings only. They are never used for text. */
const C = {
  body: '#463a5d', deep: '#30264a', edge: '#c9aecd', cream: '#fff9f0', shade: '#f1e2dc',
  beak: '#f2b45c', beakDark: '#dc9440', rose: '#e79aa6', roseDark: '#cd7d8b', gold: '#f5e2ab', goldDark: '#dcc07c',
  sage: '#9cc5ae', sageDark: '#78a58d', mauve: '#aa87af', plum: '#66547c', mouth: '#8a4a5e', cocoa: '#8b6250',
};
const outline = { stroke: C.edge, strokeWidth: 3.5, strokeLinejoin: 'round' as const };

function P({ part, children }: { part: Part; children: ReactNode }) {
  const [x, y] = ORIGINS[part];
  return <g data-part={part} style={{ transformOrigin: `${x}px ${y}px` }}>{children}</g>;
}

const Eye = ({ x }: { x: number }) => (
  <>
    <ellipse cx={x} cy={186} rx={11.5} ry={14} fill={C.deep} />
    <circle cx={x + 4} cy={180} r={4.4} fill="#fff" />
    <circle cx={x - 4} cy={192} r={2.2} fill="#fff" opacity={0.8} />
  </>
);

const Eyelid = ({ x }: { x: number }) => (
  <>
    <ellipse cx={x} cy={185} rx={15} ry={17} fill={C.cream} />
    <path d={`M${x - 12} 193q12 11 24 0`} fill="none" stroke={C.deep} strokeWidth={4} strokeLinecap="round" />
  </>
);

const Foot = ({ x }: { x: number }) => (
  <path
    d={`M${x - 30} 402c-5-11 3-19 12-16 2-9 14-11 18-3 4-8 16-6 18 3 9-3 17 5 12 16-3 9-14 12-30 12s-27-3-30-12Z`}
    fill={C.beak} stroke={C.beakDark} strokeWidth={2.5} strokeLinejoin="round"
  />
);

const Star = ({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.52 : r;
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  });
  return <polygon points={points.join(' ')} fill={fill} stroke={fill} strokeWidth={r * 0.35} strokeLinejoin="round" />;
};

/** Drawn hanging down from the left shoulder. The right wing is its mirror image. */
const WING = 'M118 248C94 242 72 278 76 318C78 346 98 352 109 337C126 312 138 268 118 248Z';

/** The whole drawing. It is rendered once: the animator moves its parts from outside React. */
export const Penguin = memo(function Penguin() {
  return (
    <svg viewBox="0 0 400 430" aria-hidden className="block size-full overflow-visible">
      <P part="shadow"><ellipse cx={200} cy={411} rx={122} ry={9} fill="#0d0916" opacity={0.28} /></P>
      <P part="root">
        <P part="body">
          <path d="M296 372q34 2 42 18-20 14-48 6Z" fill={C.body} {...outline} />
          <path d="M200 228C264 228 314 288 314 346C314 392 264 407 200 407S86 392 86 346C86 288 136 228 200 228Z" fill={C.body} {...outline} />
          <path d="M200 262C246 262 278 304 278 346C278 384 244 397 200 397S122 384 122 346C122 304 154 262 200 262Z" fill={C.cream} />
          <path d="M126 366C138 390 168 397 200 397S262 390 274 366C258 382 230 387 200 387S142 382 126 366Z" fill={C.shade} />
        </P>
        <P part="foot-left"><Foot x={150} /></P>
        <P part="foot-right"><Foot x={250} /></P>
        <P part="scarf">
          <P part="scarf-tail">
            <path d="M126 274q-8 34-18 58 14 10 32 6 8-32 8-62Z" fill={C.rose} />
            <path d="M113 319q14 9 31 6l-2 10q-19 5-33-5Z" fill={C.cream} opacity={0.75} />
          </P>
          <path d="M128 232C98 250 104 278 134 288Q200 306 266 288C296 278 302 250 272 232Z" fill={C.rose} />
          <path d="M112 270Q146 292 200 292T288 270Q282 283 266 288Q200 306 134 288Q118 283 112 270Z" fill={C.roseDark} opacity={0.55} />
          <rect x={119} y={262} width={36} height={32} rx={14} fill={C.rose} stroke={C.roseDark} strokeWidth={2.5} transform="rotate(14 137 278)" />
        </P>
        <P part="phones-neck">
          <path d="M122 258Q124 282 146 296M278 258Q276 282 254 296" fill="none" stroke={C.goldDark} strokeWidth={13} strokeLinecap="round" />
          <path d="M122 258Q124 282 146 296M278 258Q276 282 254 296" fill="none" stroke={C.gold} strokeWidth={8} strokeLinecap="round" />
          <g transform="rotate(-32 160 304)">
            <rect x={144} y={280} width={32} height={48} rx={15} fill={C.gold} stroke={C.goldDark} strokeWidth={3} /><Star x={160} y={304} r={7} fill={C.mauve} />
          </g>
          <g transform="rotate(32 240 304)">
            <rect x={224} y={280} width={32} height={48} rx={15} fill={C.gold} stroke={C.goldDark} strokeWidth={3} /><Star x={240} y={304} r={7} fill={C.mauve} />
          </g>
        </P>
        <P part="head">
          <P part="nod">
            <P part="tuft">
              <path d="M196 88C176 78 172 56 184 44C186 58 194 64 200 70C200 52 210 40 226 38C218 50 220 62 214 72C222 66 232 66 240 70C228 74 218 88 208 90Z" fill={C.body} {...outline} />
            </P>
            <path d="M200 78C268 78 314 122 314 178C314 238 264 270 200 270S86 238 86 178C86 122 132 78 200 78Z" fill={C.body} {...outline} />
            <path d="M200 136C184 104 110 108 110 176C110 230 154 258 200 258S290 230 290 176C290 108 216 104 200 136Z" fill={C.cream} />
            <P part="cheeks">
              <ellipse cx={134} cy={215} rx={17} ry={11} fill={C.rose} opacity={0.62} />
              <ellipse cx={266} cy={215} rx={17} ry={11} fill={C.rose} opacity={0.62} />
            </P>
            <P part="gaze">
              <P part="eyes"><Eye x={156} /><Eye x={244} /></P>
              <P part="eyelids"><Eyelid x={156} /><Eyelid x={244} /></P>
            </P>
            <P part="happy">
              <path d="M143 191q13-17 26 0M231 191q13-17 26 0" fill="none" stroke={C.deep} strokeWidth={5.5} strokeLinecap="round" />
            </P>
            <P part="beak">
              <P part="jaw">
                <path d="M186 208q14-5 28 0 0 19-14 19t-14-19Z" fill={C.mouth} stroke={C.beakDark} strokeWidth={3} strokeLinejoin="round" />
              </P>
              <path d="M179 202Q185 191 200 191T221 202Q216 213 204 219Q200 221 196 219Q184 213 179 202Z" fill={C.beak} />
              <path d="M189 201q6-5 13-4" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.65} />
            </P>
            <P part="headphones">
              <path d="M90 178C90 106 136 70 200 70S310 106 310 178" fill="none" stroke={C.goldDark} strokeWidth={15} strokeLinecap="round" />
              <path d="M90 178C90 106 136 70 200 70S310 106 310 178" fill="none" stroke={C.gold} strokeWidth={10} strokeLinecap="round" />
              <rect x={69} y={150} width={36} height={66} rx={17} fill={C.gold} stroke={C.goldDark} strokeWidth={3} />
              <rect x={295} y={150} width={36} height={66} rx={17} fill={C.gold} stroke={C.goldDark} strokeWidth={3} />
              <Star x={87} y={183} r={8} fill={C.mauve} /><Star x={313} y={183} r={8} fill={C.mauve} />
            </P>
            <P part="cap">
              <P part="cap-tip">
                <path d="M196 48C250 30 322 60 336 128C322 130 316 126 308 118C296 104 280 100 262 104Z" fill={C.mauve} {...outline} />
                <circle cx={328} cy={138} r={15} fill={C.gold} stroke={C.goldDark} strokeWidth={2.5} />
              </P>
              <path d="M106 124C112 70 160 40 206 44C256 48 288 82 294 124Z" fill={C.mauve} {...outline} />
              <Star x={164} y={82} r={8} fill={C.gold} /><Star x={222} y={74} r={6} fill={C.gold} /><Star x={252} y={98} r={7} fill={C.gold} />
              <path d="M104 126Q200 92 296 126" fill="none" stroke={C.edge} strokeWidth={27} strokeLinecap="round" />
              <path d="M104 126Q200 92 296 126" fill="none" stroke={C.cream} strokeWidth={21} strokeLinecap="round" />
            </P>
          </P>
        </P>
        <g data-part-group="prop">
          <P part="book">
            <path d="M200 298L138 288q-5 0-5 5v66l67 12 67-12v-66q0-5-5-5Z" fill={C.cream} stroke={C.edge} strokeWidth={2.5} />
            <P part="page"><path d="M200 299L258 288q5 0 5 5v62l-63 12Z" fill={C.cream} stroke={C.edge} strokeWidth={2} strokeLinejoin="round" /></P>
            <path d="M200 308L132 296q-5 0-5 5v68q0 5 5 6l68 12Z" fill={C.sage} />
            <path d="M200 308L268 296q5 0 5 5v68q0 5-5 6l-68 12Z" fill={C.sage} />
            <path d="M191 306.500l9 1.500 9-1.500v79l-9 1.500-9-1.500Z" fill={C.sageDark} />
            <Star x={238} y={342} r={12} fill={C.cream} />
            <path d="M142 318l34 6M142 330l24 4" stroke={C.cream} strokeWidth={4} strokeLinecap="round" opacity={0.8} />
          </P>
          <P part="notepad">
            <rect x={140} y={288} width={120} height={98} rx={11} fill={C.mauve} stroke={C.plum} strokeWidth={2.5} />
            <rect x={148} y={294} width={104} height={85} rx={6} fill={C.cream} />
            <path d="M164 288v12M182 288v12M200 288v12M218 288v12M236 288v12" stroke={C.plum} strokeWidth={4} strokeLinecap="round" />
            <P part="line-1"><path d="M162 318h70" stroke={C.mauve} strokeWidth={4} strokeLinecap="round" /></P>
            <P part="line-2"><path d="M162 336h58" stroke={C.mauve} strokeWidth={4} strokeLinecap="round" /></P>
            <P part="line-3"><path d="M162 354h66" stroke={C.mauve} strokeWidth={4} strokeLinecap="round" /></P>
          </P>
          <P part="notebook">
            <rect x={140} y={288} width={120} height={92} rx={10} fill={C.gold} stroke={C.goldDark} strokeWidth={3} />
            <path d="M160 289v90" stroke={C.goldDark} strokeWidth={4} />
            <rect x={176} y={306} width={68} height={30} rx={7} fill={C.cream} />
            <path d="M186 317h46M186 326h30" stroke={C.mauve} strokeWidth={3.500} strokeLinecap="round" />
            <path d="M226 380v18l8-6 8 6v-18Z" fill={C.mauve} />
          </P>
        </g>
        <P part="wing-left"><path d={WING} fill={C.body} {...outline} /></P>
        <P part="wing-right">
          <P part="pencil">
            <path d="M296 326l-28 34 9 7 28-34Z" fill={C.gold} stroke={C.goldDark} strokeWidth={2} strokeLinejoin="round" />
            <path d="M268 360l-6 16 15-9Z" fill={C.cream} stroke={C.goldDark} strokeWidth={2} strokeLinejoin="round" />
            <path d="M264 371l-2 5 5-3Z" fill={C.deep} />
          </P>
          <path d={WING} transform="matrix(-1 0 0 1 400 0)" fill={C.body} {...outline} />
          <P part="fish">
            <path d="M322 338c14-18 34-18 48 0 5-8 12-11 18-11-4 9-4 15 0 24-6 0-13-3-18-11-14 18-34 18-48-2Z" transform="translate(-34 -2)" fill={C.sage} stroke={C.sageDark} strokeWidth={2.5} strokeLinejoin="round" />
            <circle cx={301} cy={334} r={2.800} fill={C.deep} />
          </P>
          <P part="mug">
            <P part="steam">
              <path d="M294 300q-7-9 0-17t0-17M309 300q-7-9 0-17t0-17" fill="none" stroke={C.edge} strokeWidth={4} strokeLinecap="round" opacity={0.75} />
            </P>
            <path d="M324 321q17-2 16 12t-18 13" fill="none" stroke={C.mauve} strokeWidth={7} strokeLinecap="round" />
            <path d="M277 312h50v28q0 17-17 17h-16q-17 0-17-17Z" fill={C.cream} stroke={C.mauve} strokeWidth={3} strokeLinejoin="round" />
            <ellipse cx={302} cy={313} rx={24} ry={5.500} fill={C.cocoa} stroke={C.mauve} strokeWidth={2.5} />
            <path d="M302 347c-13-9-9-19-3-18 2 0 3 2 3 4 0-2 1-4 3-4 6-1 10 9-3 18Z" fill={C.rose} />
          </P>
        </P>
      </P>
      <g data-particles />
    </svg>
  );
});
