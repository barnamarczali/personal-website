import type { CSSProperties, ReactNode } from 'react';

type InkLinkProps = {
  href: string;
  children: ReactNode;
  /** A small mark set before the text, nudged up a pixel on hover. */
  mark?: ReactNode;
  className?: string;
};

/** The one link style: a faint hairline underline that firms up to the text colour on hover. */
export function InkLink({ href, children, mark, className = '' }: InkLinkProps) {
  const external = /^https?:/.test(href);
  return (
    <a
      href={href}
      className={`ink group ${mark ? 'whitespace-nowrap' : ''} ${className}`}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {mark && (
        <span aria-hidden="true" className="ink-mark">
          {mark}
        </span>
      )}
      <span className="ink-text">{children}</span>
    </a>
  );
}

/* -------------------------------------------------------------------------- */
/*  Inline marks: small flags and logo tiles, sized to the cap height          */
/* -------------------------------------------------------------------------- */

export function HungaryFlag() {
  return (
    <span className="ink-flag" style={{ '--tilt': '-4deg' } as CSSProperties}>
      <svg viewBox="0 0 3 2" preserveAspectRatio="none">
        <rect width="3" height="0.667" fill="#ce2939" />
        <rect width="3" height="0.667" y="0.667" fill="#ffffff" />
        <rect width="3" height="0.667" y="1.333" fill="#477050" />
      </svg>
    </span>
  );
}

export function UsFlag() {
  return (
    <span className="ink-flag" style={{ '--tilt': '3deg' } as CSSProperties}>
      <svg viewBox="0 0 30 20" preserveAspectRatio="none">
        <rect width="30" height="20" fill="#ffffff" />
        {[0, 2, 4, 6, 8, 10, 12].map((i) => (
          <rect key={i} width="30" height={20 / 13} y={(i * 20) / 13} fill="#b22234" />
        ))}
        <rect width="12" height={(7 * 20) / 13} fill="#3c3b6e" />
      </svg>
    </span>
  );
}

/** A square logo tile: a 64px image drawn at cap height, rounded like an app icon. */
export function Logo({ src }: { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={16} height={16} className="ink-tile" />
  );
}

/** A crest with no tile: the transparent artwork, outlined in white so it holds on any sky. */
export function Crest({ src }: { src: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" height={20} className="ink-crest" />
  );
}

/** A flag and a place name, as plain text: no link. */
export function Place({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <span className="whitespace-nowrap">
      <span aria-hidden="true" className="ink-mark">
        {mark}
      </span>
      {children}
    </span>
  );
}

export function ScoutyMark() {
  return <Logo src="/logos/scouty.png" />;
}
