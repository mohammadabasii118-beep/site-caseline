import type { SeasonId } from '../types/store';

interface SeasonalEffectsProps {
  season: SeasonId | null;
  enabled: boolean;
  variant?: 'header' | 'hero';
}

interface ParticleSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
}

const HEADER_PARTICLES: ParticleSpec[] = [
  { left: '6%', size: 5, duration: '9s', delay: '0s', opacity: 0.42 },
  { left: '22%', size: 4, duration: '11s', delay: '-3s', opacity: 0.34 },
  { left: '41%', size: 6, duration: '10s', delay: '-6s', opacity: 0.32 },
  { left: '63%', size: 4, duration: '12s', delay: '-1.5s', opacity: 0.38 },
  { left: '79%', size: 5, duration: '9.5s', delay: '-5s', opacity: 0.35 },
  { left: '93%', size: 4, duration: '11.5s', delay: '-2s', opacity: 0.3 },
];

const HERO_PARTICLES: ParticleSpec[] = [
  { left: '5%', size: 6, duration: '11s', delay: '0s', opacity: 0.5 },
  { left: '16%', size: 5, duration: '13s', delay: '-4s', opacity: 0.38 },
  { left: '29%', size: 7, duration: '12s', delay: '-7s', opacity: 0.44 },
  { left: '43%', size: 4, duration: '14s', delay: '-2s', opacity: 0.36 },
  { left: '57%', size: 6, duration: '10.5s', delay: '-5.5s', opacity: 0.46 },
  { left: '71%', size: 5, duration: '13.5s', delay: '-1s', opacity: 0.36 },
  { left: '84%', size: 7, duration: '11.5s', delay: '-8s', opacity: 0.42 },
  { left: '94%', size: 4, duration: '12.5s', delay: '-3.5s', opacity: 0.4 },
];

export function SeasonalEffects({
  season,
  enabled,
  variant = 'hero',
}: SeasonalEffectsProps) {
  if (!season || !enabled) return null;

  const particles = variant === 'header' ? HEADER_PARTICLES : HERO_PARTICLES;

  if (season === 'summer') {
    return (
      <div
        aria-hidden="true"
        className="season-effects-layer pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <div
          className={
            variant === 'header'
              ? 'season-sun-ray season-sun-ray-header'
              : 'season-sun-ray season-sun-ray-hero'
          }
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="season-effects-layer pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {particles.map((p, idx) => {
        if (season === 'spring') {
          return (
            <span
              key={idx}
              className="season-petal"
              style={{
                left: p.left,
                width: `${p.size + 2}px`,
                height: `${p.size + 4}px`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          );
        }

        if (season === 'autumn') {
          return (
            <span
              key={idx}
              className={
                idx % 2 === 0 ? 'season-leaf' : 'season-leaf season-leaf-gold'
              }
              style={{
                left: p.left,
                width: `${p.size + 3}px`,
                height: `${p.size + 5}px`,
                opacity: p.opacity,
                animationDuration: p.duration,
                animationDelay: p.delay,
              }}
            />
          );
        }

        return (
          <span
            key={idx}
            className="season-flake"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              opacity: p.opacity + 0.12,
              animationDuration: p.duration,
              animationDelay: p.delay,
            }}
          />
        );
      })}
    </div>
  );
}
