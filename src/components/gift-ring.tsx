/**
 * Landing hero: a ring of names where each gives to the next, the single-chain draw the
 * engine produces. Arcs draw in once on load (CSS only; reduced motion shows them at rest).
 */
const NAMES = ["Ama", "Tomás", "Priya", "Kofi", "Chloé", "Yaw", "Daniel", "Efua"];
const C = 300;
const R_NAME = 222;
const R_ARC = 172;

const pt = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};

export function GiftRing() {
  const step = 360 / NAMES.length;
  return (
    <figure className="mx-auto w-full max-w-[600px]">
      <svg viewBox="0 0 600 600" className="gift-ring h-auto w-full" role="img" aria-labelledby="ring-title">
        <title id="ring-title">Eight people in one gift loop: each gives to the next.</title>
        <defs>
          <linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c8102e" />
            <stop offset="0.55" stopColor="#a0185a" />
            <stop offset="1" stopColor="#5b2a86" />
          </linearGradient>
          <marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M1 1l7 4-7 4" fill="none" stroke="#a0185a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>
        {NAMES.map((_, i) => {
          const [x1, y1] = pt(R_ARC, i * step + 11);
          const [x2, y2] = pt(R_ARC, (i + 1) * step - 11);
          return (
            <path
              key={`a${i}`}
              d={`M${x1.toFixed(1)} ${y1.toFixed(1)} A${R_ARC} ${R_ARC} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`}
              pathLength={1}
              fill="none"
              stroke="url(#ribbon)"
              strokeWidth="3"
              strokeLinecap="round"
              markerEnd="url(#tip)"
              className="ring-arc"
              style={{ animationDelay: `${600 + i * 160}ms` }}
            />
          );
        })}
        {NAMES.map((name, i) => {
          const [x, y] = pt(R_NAME, i * step);
          const w = name.length * 13 + 40;
          return (
            <g key={name} className="ring-name" style={{ animationDelay: `${i * 60}ms` }}>
              <rect x={x - w / 2} y={y - 26} width={w} height={52} rx={26} fill="#fff" stroke="#d2d2d7" />
              <text x={x} y={y + 8} textAnchor="middle" fontSize="22" fontWeight="500" fill="#1d1d1f">
                {name}
              </text>
            </g>
          );
        })}
        <text x={C} y={C - 6} textAnchor="middle" fontSize="44" fontWeight="600" fill="#1d1d1f" letterSpacing="-1.5">
          8 people
        </text>
        <text x={C} y={C + 28} textAnchor="middle" fontSize="18" fill="#6e6e73">
          one loop, no one left out
        </text>
      </svg>
    </figure>
  );
}
