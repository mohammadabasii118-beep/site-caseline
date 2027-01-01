import type { SeasonId } from '../types/store';

interface SeasonalEffectsProps {
  season: SeasonId | null;
  enabled: boolean;
}

interface ParticleSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
}

const SPRING_PETALS: ParticleSpec[] = [
  { left: '4%', size: 8, duration: '18s', delay: '-2s', opacity: 0.36 },
  { left: '14%', size: 6, duration: '23s', delay: '-11s', opacity: 0.28 },
  { left: '25%', size: 9, duration: '20s', delay: '-6s', opacity: 0.32 },
  { left: '38%', size: 7, duration: '25s', delay: '-16s', opacity: 0.26 },
  { left: '49%', size: 8, duration: '19s', delay: '-4s', opacity: 0.3 },
  { left: '61%', size: 6, duration: '24s', delay: '-13s', opacity: 0.26 },
  { left: '72%', size: 9, duration: '21s', delay: '-8s', opacity: 0.34 },
  { left: '84%', size: 7, duration: '22s', delay: '-1s', opacity: 0.28 },
  { left: '93%', size: 6, duration: '26s', delay: '-18s', opacity: 0.25 },
];

const AUTUMN_LEAVES: ParticleSpec[] = [
  { left: '5%', size: 9, duration: '19s', delay: '-3s', opacity: 0.34 },
  { left: '17%', size: 8, duration: '24s', delay: '-14s', opacity: 0.28 },
  { left: '28%', size: 10, duration: '21s', delay: '-7s', opacity: 0.32 },
  { left: '42%', size: 7, duration: '26s', delay: '-18s', opacity: 0.25 },
  { left: '54%', size: 9, duration: '20s', delay: '-5s', opacity: 0.3 },
  { left: '67%', size: 8, duration: '23s', delay: '-12s', opacity: 0.28 },
  { left: '79%', size: 10, duration: '22s', delay: '-9s', opacity: 0.32 },
  { left: '91%', size: 7, duration: '25s', delay: '-1s', opacity: 0.27 },
];

const WINTER_FLAKES: ParticleSpec[] = [
  { left: '3%', size: 4, duration: '18s', delay: '-1s', opacity: 0.55 },
  { left: '9%', size: 3, duration: '24s', delay: '-12s', opacity: 0.42 },
  { left: '15%', size: 5, duration: '21s', delay: '-6s', opacity: 0.48 },
  { left: '22%', size: 3, duration: '26s', delay: '-17s', opacity: 0.38 },
  { left: '29%', size: 4, duration: '19s', delay: '-9s', opacity: 0.52 },
  { left: '36%', size: 6, duration: '23s', delay: '-3s', opacity: 0.4 },
  { left: '43%', size: 3, duration: '25s', delay: '-14s', opacity: 0.44 },
  { left: '50%', size: 4, duration: '20s', delay: '-8s', opacity: 0.5 },
  { left: '57%', size: 5, duration: '22s', delay: '-15s', opacity: 0.42 },
  { left: '64%', size: 3, duration: '27s', delay: '-4s', opacity: 0.36 },
  { left: '71%', size: 4, duration: '19s', delay: '-11s', opacity: 0.52 },
  { left: '78%', size: 5, duration: '24s', delay: '-19s', opacity: 0.44 },
  { left: '84%', size: 3, duration: '21s', delay: '-7s', opacity: 0.45 },
  { left: '90%', size: 4, duration: '23s', delay: '-2s', opacity: 0.5 },
  { left: '96%', size: 3, duration: '26s', delay: '-13s', opacity: 0.4 },
];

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
        </div>
      )}

      {enabled && season === 'spring' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          {SPRING_PETALS.map((p, idx) => (
            <span
              key={idx}
              className="season-petal"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size + 2}px`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      )}

      {enabled && season === 'autumn' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          {AUTUMN_LEAVES.map((p, idx) => (
            <span
              key={idx}
              className={
                idx % 2 === 0 ? 'season-leaf' : 'season-leaf season-leaf-gold'
              }
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size + 3}px`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      )}

      {enabled && season === 'winter' && (
        <div className="season-particles-layer absolute inset-0 overflow-hidden pointer-events-none">
          {WINTER_FLAKES.map((p, idx) => (
            <span
              key={idx}
              className="season-flake"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
