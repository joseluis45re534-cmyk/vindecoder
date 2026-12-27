import { useId } from 'react';
import type { DamageItem, Zone } from '@/lib/history-model';

// The car seen from above, with the areas marked that the damage records name. The same drawing as
// in the PDF: the lines are CAR from src/lib/pdf/assets.ts as SVG paths (importing that file would
// load the PDF's fonts too) and the areas are those of carMap() in src/lib/pdf/kit.ts.

const BODY = 'M17 15C8 18 4 28 4 46C4 64 8 74 17 77C32 82 62 83 97 83C131 83 160 82 175 78.5C190 74 196 62 196 46C196 30 190 18 175 13.5C160 10 131 9 97 9C62 9 32 10 17 15Z';
const GLASS =
  'M117 25.5C122 38 122 54 117 66.5L139 74.5C148 57 148 35 139 17.5L117 25.5ZM57 27C53.5 39 53.5 53 57 65L40 71.5C33 55 33 37 40 20.5L57 27ZM47 16.5L61 22.5L113 21.5L133 15.2C110 12.6 72 12.6 47 16.5ZM47 75.5L61 69.5L113 70.5L133 76.8C110 79.4 72 79.4 47 75.5Z';
const LINES = 'M146 21C164 22 178 26 187 33M146 71C164 70 178 66 187 59M87 12.8L87 22M87 79.2L87 70M30 22C25 36 25 56 30 70';
const LIGHTS =
  'M178.5 17.5C187 20.5 191.5 27 193 33.5L187.5 31C185 26.5 182 23 177 20.5L178.5 17.5ZM178.5 74.5C187 71.5 191.5 65 193 58.5L187.5 61C185 65.5 182 69 177 71.5L178.5 74.5ZM13 19.5C9.5 22.5 7.6 27 6.8 32L10.6 32C11.6 27.5 13.4 24.4 16.4 22L13 19.5ZM13 72.5C9.5 69.5 7.6 65 6.8 60L10.6 60C11.6 64.5 13.4 67.6 16.4 70L13 72.5Z';
const MIRRORS = 'M127 10C126 5 130 2.6 134.5 3.4C136 6 135.4 8.8 133.6 10.4L127 10ZM127 82C126 87 130 89.4 134.5 88.6C136 86 135.4 83.2 133.6 81.6L127 82Z';

const AREA: Record<Zone, [x: number, y: number, w: number, h: number]> = {
  front: [150, 0, 50, 92], rear: [0, 0, 41, 92], left: [0, 0, 200, 25], right: [0, 67, 200, 25],
  'front-left': [132, 0, 68, 46], 'front-right': [132, 46, 68, 46], 'rear-left': [0, 0, 62, 46], 'rear-right': [0, 46, 62, 46],
  roof: [57, 24, 60, 44], all: [0, 0, 200, 92],
};
/** Where the numbers of an area stand. */
const SPOT: Record<Zone, [x: number, y: number]> = {
  front: [172, 46], rear: [21, 46], left: [87, 15], right: [87, 77], 'front-left': [164, 25], 'front-right': [164, 67], 'rear-left': [27, 25],
  'rear-right': [27, 67], roof: [87, 46], all: [87, 46],
};

/** Each item's place in `damage`, counted from 1, stands on the areas it names. */
export default function CarMap({ damage }: { damage: DamageItem[] }) {
  const clip = useId();
  const zones = [...new Set(damage.flatMap((d) => d.zones))];
  const numbers = zones.map((z) => ({ z, text: damage.flatMap((d, i) => (d.zones.includes(z) ? i + 1 : [])).join(', ') }));
  return (
    <svg viewBox="-16 -16 232 124" className="w-full" role="img" aria-label={`Car seen from above. Damage on record: ${damage.map((d) => d.text).join(', ')}.`}>
      <clipPath id={clip}><path d={BODY} /></clipPath>
      <path d={MIRRORS} className="fill-slate-200 stroke-slate-500" strokeWidth="1.4" />
      <path d={BODY} className="fill-white" />
      <g clipPath={`url(#${clip})`} className="fill-red-300">
        {zones.map((z) => <rect key={z} x={AREA[z][0]} y={AREA[z][1]} width={AREA[z][2]} height={AREA[z][3]} />)}
      </g>
      <path d={GLASS} className="fill-slate-200 stroke-slate-500" strokeWidth="1.2" />
      <path d={LIGHTS} className="fill-white stroke-slate-500" strokeWidth="1" />
      <path d={LINES} className="fill-none stroke-slate-400" strokeWidth="1.1" />
      <path d={BODY} className="fill-none stroke-slate-600" strokeWidth="2" />
      <g className="fill-slate-600 text-[9.5px] font-semibold" textAnchor="middle">
        <text x="100" y="-5">Left side</text>
        <text x="100" y="104">Right side</text>
        <text transform="translate(-5 46) rotate(-90)">Rear</text>
        <text transform="translate(205 46) rotate(90)">Front</text>
      </g>
      {numbers.map(({ z, text }) => {
        const w = Math.max(15, text.length * 5.2 + 7);
        // "All over" and the roof share the middle: one stands above the other.
        const shift = z === 'all' && zones.includes('roof') ? -9 : z === 'roof' && zones.includes('all') ? 9 : 0;
        const [x, y] = [Math.min(Math.max(SPOT[z][0], w / 2 + 2), 198 - w / 2), SPOT[z][1] + shift];
        return (
          <g key={z}>
            <rect x={x - w / 2} y={y - 7.5} width={w} height="15" rx="7.5" className="fill-red-700 stroke-white" strokeWidth="1.5" />
            <text x={x} y={y + 3.4} textAnchor="middle" className="fill-white text-[9.5px] font-bold">{text}</text>
          </g>
        );
      })}
    </svg>
  );
}
