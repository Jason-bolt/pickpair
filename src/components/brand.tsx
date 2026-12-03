import Link from "next/link";

/** Two linked arcs: one person gives, the next receives. */
export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pp-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c8102e" />
          <stop offset="0.55" stopColor="#a0185a" />
          <stop offset="1" stopColor="#5b2a86" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="16" r="8" fill="none" stroke="url(#pp-mark)" strokeWidth="3.2" />
      <circle cx="20" cy="16" r="8" fill="none" stroke="#1d1d1f" strokeWidth="3.2" strokeDasharray="30 20" strokeDashoffset="-6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-md text-[19px] font-semibold tracking-[-0.03em] text-ink">
      <Mark />
      {process.env.NEXT_PUBLIC_APP_NAME}
    </Link>
  );
}
