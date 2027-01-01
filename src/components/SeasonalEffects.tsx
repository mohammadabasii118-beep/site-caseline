import type { SeasonId } from '../types/store';

interface SeasonalEffectsProps {
  season: SeasonId | null;
  enabled: boolean;
}

interface ParticleSpec {
  left: string;
  top?: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
}

const SPRING_BLOSSOMS: ParticleSpec[] = [
  { left: '4%', size: 22, duration: '18s', delay: '-2s', opacity: 0.62 },
  { left: '13%', size: 17, duration: '23s', delay: '-11s', opacity: 0.48 },
  { left: '23%', size: 24, duration: '20s', delay: '-6s', opacity: 0.56 },
  { left: '34%', size: 16, duration: '25s', delay: '-16s', opacity: 0.44 },
  { left: '46%', size: 20, duration: '19s', delay: '-4s', opacity: 0.52 },
  { left: '58%', size: 18, duration: '24s', delay: '-13s', opacity: 0.46 },
  { left: '69%', size: 24, duration: '21s', delay: '-8s', opacity: 0.58 },
  { left: '80%', size: 19, duration: '22s', delay: '-1s', opacity: 0.5 },
  { left: '91%', size: 16, duration: '26s', delay: '-18s', opacity: 0.44 },
];

const SUMMER_SUNS: ParticleSpec[] = [
  { left: '6%', top: '18%', size: 24, duration: '8s', delay: '-1s', opacity: 0.55 },
  { left: '16%', top: '62%', size: 16, duration: '10s', delay: '-4s', opacity: 0.45 },
  { left: '29%', top: '28%', size: 18, duration: '9s', delay: '-6s', opacity: 0.48 },
  { left: '52%', top: '14%', size: 20, duration: '11s', delay: '-2s', opacity: 0.42 },
  { left: '68%', top: '72%', size: 18, duration: '9.5s', delay: '-5s', opacity: 0.48 },
  { left: '83%', top: '24%', size: 26, duration: '8.5s', delay: '-3s', opacity: 0.58 },
  { left: '92%', top: '54%', size: 19, duration: '10.5s', delay: '-7s', opacity: 0.46 },
];

const AUTUMN_LEAVES: ParticleSpec[] = [
  { left: '5%', size: 24, duration: '19s', delay: '-3s', opacity: 0.56 },
  { left: '16%', size: 19, duration: '24s', delay: '-14s', opacity: 0.46 },
  { left: '27%', size: 26, duration: '21s', delay: '-7s', opacity: 0.54 },
  { left: '39%', size: 18, duration: '26s', delay: '-18s', opacity: 0.42 },
  { left: '51%', size: 22, duration: '20s', delay: '-5s', opacity: 0.5 },
  { left: '63%', size: 20, duration: '23s', delay: '-12s', opacity: 0.48 },
  { left: '75%', size: 26, duration: '22s', delay: '-9s', opacity: 0.56 },
  { left: '86%', size: 19, duration: '25s', delay: '-1s', opacity: 0.46 },
  { left: '94%', size: 22, duration: '21s', delay: '-16s', opacity: 0.5 },
];

const WINTER_STARS: ParticleSpec[] = [
  { left: '3%', size: 20, duration: '17s', delay: '-1s', opacity: 0.62 },
  { left: '10%', size: 14, duration: '23s', delay: '-12s', opacity: 0.48 },
  { left: '17%', size: 24, duration: '20s', delay: '-6s', opacity: 0.58 },
  { left: '25%', size: 15, duration: '25s', delay: '-17s', opacity: 0.46 },
  { left: '33%', size: 22, duration: '18s', delay: '-9s', opacity: 0.56 },
  { left: '42%', size: 16, duration: '22s', delay: '-3s', opacity: 0.5 },
  { left: '50%', size: 24, duration: '19s', delay: '-14s', opacity: 0.58 },
  { left: '59%', size: 14, duration: '26s', delay: '-8s', opacity: 0.46 },
  { left: '67%', size: 21, duration: '21s', delay: '-15s', opacity: 0.54 },
  { left: '75%', size: 16, duration: '24s', delay: '-4s', opacity: 0.5 },
  { left: '83%', size: 25, duration: '18s', delay: '-11s', opacity: 0.6 },
  { left: '90%', size: 15, duration: '22s', delay: '-19s', opacity: 0.48 },
  { left: '96%', size: 20, duration: '20s', delay: '-7s', opacity: 0.56 },
];

function StarSnowflakeSvg({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2v20" />
      <path d="M2 12h20" />
      <path d="m4.93 4.93 14.14 14.14" />
      <path d="m19.07 4.93-14.14 14.14" />
      <path d="m9 4 3 3 3-3" />
      <path d="m9 20 3-3 3 3" />
      <path d="m4 9 3 3-3 3" />
      <path d="m20 9-3 3 3 3" />
    </svg>
  );
}

function BlossomSvg({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="12" cy="6.2" r="4" opacity="0.92" />
      <circle cx="17.5" cy="10.2" r="4" opacity="0.88" />
      <circle cx="15.4" cy="16.7" r="4" opacity="0.92" />
      <circle cx="8.6" cy="16.7" r="4" opacity="0.88" />
      <circle cx="6.5" cy="10.2" r="4" opacity="0.92" />
      <circle cx="12" cy="12" r="2.6" fill="#FDE047" />
    </svg>
  );
}

function AutumnLeafSvg({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2 9.8 6.8 6.2 5.2l1.1 4.4L3 10.6l3.4 3L5.2 17l4.6-.8L11.2 22h1.6l1.4-5.8 4.6.8-1.2-3.4 3.4-3-4.3-1 1.1-4.4-3.6 1.6L12 2Z" />
    </svg>
  );
}

function SunSparkleSvg({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </svg>
  );
}

export function SeasonalEffects({ season, enabled }: SeasonalEffectsProps) {
  if (!season) return null;

  return (
    <div
      aria-hidden="true"
      className="season-bg-fixed caseline-no-print select-none"
    >
      {enabled && season === 'summer' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          <div className="season-sun-halo season-sun-halo-primary" />
          <div className="season-sun-halo season-sun-halo-secondary" />
          {SUMMER_SUNS.map((p, idx) => (
            <span
              key={idx}
              className="season-item season-item-sun"
              style={{
                left: p.left,
                top: p.top,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            >
              <SunSparkleSvg size={p.size} />
            </span>
          ))}
        </div>
      )}

      {enabled && season === 'spring' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          {SPRING_BLOSSOMS.map((p, idx) => (
            <span
              key={idx}
              className="season-item season-item-blossom"
              style={{
                left: p.left,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            >
              <BlossomSvg size={p.size} />
            </span>
          ))}
        </div>
      )}

      {enabled && season === 'autumn' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          {AUTUMN_LEAVES.map((p, idx) => (
            <span
              key={idx}
              className={`season-item season-item-leaf ${
                idx % 3 === 1
                  ? 'season-item-leaf-red'
                  : idx % 3 === 2
                  ? 'season-item-leaf-amber'
                  : ''
              }`}
              style={{
                left: p.left,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            >
              <AutumnLeafSvg size={p.size} />
            </span>
          ))}
        </div>
      )}

      {enabled && season === 'winter' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          {WINTER_STARS.map((p, idx) => (
            <span
              key={idx}
              className="season-item season-item-star"
              style={{
                left: p.left,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            >
              <StarSnowflakeSvg size={p.size} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
