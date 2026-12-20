/** Platform, rails and headlights dissolving into fog. Pure SVG + CSS, no images. */
export function FogScene() {
  const VX = 600;
  const VY = 420;
  // Sleepers get closer together toward the horizon, like real perspective.
  const sleepers = Array.from({ length: 16 }, (_, i) => {
    const k = Math.pow((i + 1) / 16, 2.1);
    const y = VY + (800 - VY) * k;
    const half = 4 + 175 * k;
    return { y, x1: VX - half - 22 * k, x2: VX + half + 22 * k, o: 0.1 + 0.5 * k, w: 1 + 4 * k };
  });
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1510" />
          <stop offset="0.42" stopColor="#1f3b30" />
          <stop offset="0.53" stopColor="#7f9488" />
          <stop offset="0.6" stopColor="#25382f" />
          <stop offset="1" stopColor="#0b150f" />
        </linearGradient>
        <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3cf" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#f4d27a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#f4d27a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="redglow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ff6a58" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ff6a58" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="platform" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0d1913" />
          <stop offset="1" stopColor="#233a30" />
        </linearGradient>
        <filter id="soft" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
        <linearGradient id="vignette" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#0a1510" stopOpacity="0" />
          <stop offset="1" stopColor="#0a1510" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      <rect width="1200" height="800" fill="url(#sky)" />

      {/* platform on the left, with its safety line */}
      <polygon points={`0,800 0,470 ${VX - 40},${VY + 6} ${VX - 150},560 120,800`} fill="url(#platform)" />
      <polygon points={`120,800 ${VX - 150},560 ${VX - 40},${VY + 6} ${VX - 32},${VY + 6} ${VX - 138},560 150,800`} fill="#e3a41b" opacity="0.8" />
      {/* roof columns fading into the haze */}
      {[0.2, 0.34, 0.5, 0.68].map((k, i) => (
        <rect key={i} x={VX - 40 - 520 * (1 - k) * 1.0 - 4} y={VY - 140 * k - 20} width={2 + 7 * k} height={140 * k + 30} fill="#07100b" opacity={0.25 + k * 0.5} />
      ))}

      {/* the track */}
      <path d={`M${VX - 5},${VY} L${VX - 190},800 L${VX - 168},800 L${VX - 3},${VY}Z`} fill="#c9c3b0" opacity="0.5" />
      <path d={`M${VX + 5},${VY} L${VX + 190},800 L${VX + 168},800 L${VX + 3},${VY}Z`} fill="#c9c3b0" opacity="0.5" />
      {sleepers.map((s, i) => (
        <line key={i} x1={s.x1} x2={s.x2} y1={s.y} y2={s.y} stroke="#8c957f" strokeOpacity={s.o} strokeWidth={s.w} />
      ))}

      {/* signal gantry, red lamp */}
      <g opacity="0.95">
        <rect x="866" y="352" width="5" height="96" fill="#050c08" />
        <rect x="858" y="342" width="21" height="30" rx="3" fill="#050c08" />
        <circle cx="868.5" cy="352" r="46" fill="url(#redglow)" />
        <circle cx="868.5" cy="352" r="5.5" fill="#ff7a68" />
      </g>

      {/* fog banks */}
      <g filter="url(#soft)">
        <g className="fog-drift-a">
          <ellipse cx="300" cy="440" rx="460" ry="46" fill="#cfd8d0" opacity="0.5" />
          <ellipse cx="900" cy="470" rx="420" ry="40" fill="#dfe5dc" opacity="0.42" />
        </g>
        <g className="fog-drift-b">
          <ellipse cx="620" cy="520" rx="560" ry="56" fill="#b9c5bb" opacity="0.4" />
          <ellipse cx="200" cy="600" rx="400" ry="50" fill="#a9b8ad" opacity="0.3" />
        </g>
      </g>

      {/* the train, barely there */}
      <g className="headlight">
        <ellipse cx={VX} cy={VY - 2} rx="170" ry="70" fill="url(#halo)" />
        <circle cx={VX - 11} cy={VY - 4} r="5" fill="#fff6d8" />
        <circle cx={VX + 11} cy={VY - 4} r="5" fill="#fff6d8" />
      </g>

      <rect width="1200" height="800" fill="url(#vignette)" />
    </svg>
  );
}
