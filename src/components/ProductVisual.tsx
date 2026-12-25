import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import type { Product, StudioVisualKey } from '../types/store';

interface ProductVisualProps {
  product: Product;
  selectedColorHex?: string;
  className?: string;
}

function StudioVectorFallback({
  visualKey,
  accentHex,
}: {
  visualKey: StudioVisualKey;
  accentHex: string;
}) {
  if (visualKey === 'clear-case') {
    return (
      <svg
        viewBox="0 0 400 300"
        className="w-full h-full"
        role="img"
        aria-label="قاب شفاف ضدضربه مگ‌سیف"
      >
        <defs>
          <radialGradient id="studioBg1" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="#F5F8FB" />
            <stop offset="100%" stopColor="#DFE6EE" />
          </radialGradient>
          <linearGradient id="glassShell" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#E2E8F0" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.78" />
          </linearGradient>
          <filter id="softShadow1" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="8" />
            <feOffset dx="0" dy="10" result="offsetblur" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.16" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="400" height="300" fill="url(#studioBg1)" />
        <ellipse cx="200" cy="248" rx="76" ry="12" fill="#94A3B8" opacity="0.22" />
        <g transform="rotate(-12 200 148)" filter="url(#softShadow1)">
          <rect
            x="146"
            y="48"
            width="108"
            height="198"
            rx="24"
            fill="url(#glassShell)"
            stroke="#94A3B8"
            strokeWidth="2.5"
          />
          <rect
            x="152"
            y="54"
            width="96"
            height="186"
            rx="19"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            opacity="0.85"
          />
          <rect
            x="158"
            y="60"
            width="44"
            height="46"
            rx="12"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1.8"
          />
          <circle cx="171" cy="73" r="6" fill="#CBD5E1" />
          <circle cx="171" cy="93" r="6" fill="#CBD5E1" />
          <circle cx="189" cy="83" r="6" fill="#CBD5E1" />
          <circle
            cx="200"
            cy="154"
            r="28"
            fill="none"
            stroke={accentHex === '#E2E8F0' ? '#FFFFFF' : accentHex}
            strokeWidth="5.5"
            opacity="0.9"
          />
          <rect
            x="197"
            y="190"
            width="6"
            height="18"
            rx="3"
            fill={accentHex === '#E2E8F0' ? '#FFFFFF' : accentHex}
            opacity="0.9"
          />
          <path
            d="M156 196 L236 62"
            stroke="#FFFFFF"
            strokeWidth="10"
            opacity="0.28"
            strokeLinecap="round"
          />
        </g>
      </svg>
    );
  }

  if (visualKey === 'braided-cable') {
    const cableColor = accentHex === '#0F172A' ? '#1E293B' : accentHex;
    return (
      <svg
        viewBox="0 0 400 300"
        className="w-full h-full"
        role="img"
        aria-label="کابل شارژ تایپ‌سی بافته‌شده ۱۰۰ وات"
      >
        <defs>
          <radialGradient id="studioBg2" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="#F5F8FB" />
            <stop offset="100%" stopColor="#DFE6EE" />
          </radialGradient>
          <filter id="softShadow2" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="7" />
            <feOffset dx="0" dy="9" result="offsetblur" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.18" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="400" height="300" fill="url(#studioBg2)" />
        <ellipse cx="200" cy="236" rx="96" ry="13" fill="#64748B" opacity="0.2" />
        <g filter="url(#softShadow2)">
          <rect
            x="116"
            y="88"
            width="168"
            height="122"
            rx="61"
            fill="none"
            stroke={cableColor}
            strokeWidth="14"
          />
          <rect
            x="128"
            y="100"
            width="144"
            height="98"
            rx="49"
            fill="none"
            stroke={cableColor}
            strokeWidth="12"
            opacity="0.88"
          />
          <rect
            x="116"
            y="88"
            width="168"
            height="122"
            rx="61"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeDasharray="4 6"
            opacity="0.35"
          />
          <rect
            x="182"
            y="185"
            width="36"
            height="34"
            rx="7"
            fill="#0F172A"
            opacity="0.92"
          />
          <rect x="190" y="72" width="38" height="22" rx="6" fill="#334155" />
          <rect x="228" y="77" width="16" height="12" rx="3" fill="#CBD5E1" />
          <rect x="172" y="102" width="38" height="22" rx="6" fill="#334155" />
          <rect x="156" y="107" width="16" height="12" rx="3" fill="#CBD5E1" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 400 300"
      className="w-full h-full"
      role="img"
      aria-label="کارت حافظه میکرو اس‌دی ۱۲۸ گیگابایت"
    >
      <defs>
        <radialGradient id="studioBg3" cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#F5F8FB" />
          <stop offset="100%" stopColor="#DFE6EE" />
        </radialGradient>
        <linearGradient id="sdBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <filter id="softShadow3" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="8" />
          <feOffset dx="0" dy="10" result="offsetblur" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.22" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect width="400" height="300" fill="url(#studioBg3)" />
      <ellipse cx="200" cy="236" rx="66" ry="11" fill="#64748B" opacity="0.24" />
      <g transform="rotate(8 200 148)" filter="url(#softShadow3)">
        <path
          d="M150 76 L236 76 L252 94 L252 214 A12 12 0 0 1 240 226 L150 226 A12 12 0 0 1 138 214 L138 88 A12 12 0 0 1 150 76 Z"
          fill="url(#sdBody)"
        />
        <rect x="148" y="88" width="84" height="44" rx="6" fill={accentHex} />
        <rect x="148" y="138" width="84" height="6" rx="3" fill="#334155" />
        <text
          x="190"
          y="117"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="20"
          fontWeight="700"
          fontFamily="Vazirmatn, sans-serif"
        >
          128GB
        </text>
        <text
          x="195"
          y="174"
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="12"
          fontWeight="600"
          fontFamily="sans-serif"
        >
          U3 · V30 · A2
        </text>
        <text
          x="195"
          y="196"
          textAnchor="middle"
          fill="#64748B"
          fontSize="10"
          fontWeight="500"
          fontFamily="sans-serif"
        >
          microSDXC
        </text>
      </g>
    </svg>
  );
}

export function ProductVisual({
  product,
  selectedColorHex,
  className = '',
}: ProductVisualProps) {
  const [imageError, setImageError] = useState(false);
  const accentHex = selectedColorHex || product.colors[0]?.hex || '#2563EB';

  useEffect(() => {
    setImageError(false);
  }, [product.imageUrl]);

  if (product.imageUrl && !imageError) {
    return (
      <img
        src={product.imageUrl}
        alt={product.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImageError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  if (product.visualKey) {
    return (
      <div className={`w-full h-full ${className}`}>
        <StudioVectorFallback
          visualKey={product.visualKey}
          accentHex={accentHex}
        />
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400 gap-2 ${className}`}
    >
      <Package className="w-8 h-8" strokeWidth={1.5} />
      <span className="text-xs font-medium text-slate-500">{product.name}</span>
    </div>
  );
}
