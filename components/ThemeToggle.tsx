'use client';

import { useTheme } from '@/lib/theme';

/** A pixel sun by night, a pixel moon by day: the icon shows where a click takes you. */
export default function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`switch to ${next} theme`}
      title={`switch to ${next} theme`}
      className="relative top-[2px] -m-1.5 p-1.5 text-brand-text/75 hover:text-brand-text transition-colors duration-200"
    >
      <svg viewBox="0 0 9 9" width="13" height="13" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
        {next === 'light' ? (
          <>
            <rect x="3" y="3" width="3" height="3" />
            <rect x="4" y="0" width="1" height="2" />
            <rect x="4" y="7" width="1" height="2" />
            <rect x="0" y="4" width="2" height="1" />
            <rect x="7" y="4" width="2" height="1" />
            <rect x="1" y="1" width="1" height="1" />
            <rect x="7" y="1" width="1" height="1" />
            <rect x="1" y="7" width="1" height="1" />
            <rect x="7" y="7" width="1" height="1" />
          </>
        ) : (
          <path d="M3 0h3v1H4v1H3v5h1v1h2v1H3V8H2V7H1V2h1V1h1z M6 7h2v1H6z M8 6h1v1H8z" />
        )}
      </svg>
    </button>
  );
}
