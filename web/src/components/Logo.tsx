import { Link } from "react-router-dom";

/** Two rails with a deliberate gap: the "slack" in the line. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="var(--board)" />
      <path d="M5 11h9M18 11h9M5 21h9M18 21h9" stroke="var(--board-ink)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.6" fill="var(--amber)" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 no-underline text-ink" aria-label="SlackLine home">
      <LogoMark />
      <span className="display text-[1.55rem] leading-none">SlackLine</span>
    </Link>
  );
}
