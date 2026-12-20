'use client';

import { useCallback, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import GuitarStrings from '@/components/GuitarStrings';
import Skyline from '@/components/skyline/Skyline';
import ThemeToggle from '@/components/ThemeToggle';
import { useKeySequence } from '@/lib/hooks';

const NAV = [{ href: '/music', label: 'music' }];
const GITHUB = 'https://github.com/barnamarczali';
const NIREK = 'https://www.nirekshetty.com';

/**
 * Everything that persists across pages: the skyline, the header and the strum
 * easter egg. Living in the layout means the skyline is
 * built once and its intro only plays on the first visit.
 */
export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [strumOpen, setStrumOpen] = useState(false);
  // The page text waits for the skyline's entrance to cue it.
  const [textCued, setTextCued] = useState(false);
  const cueText = useCallback(() => setTextCued(true), []);

  const openStrum = useCallback(() => setStrumOpen(true), []);
  useKeySequence('strum', openStrum);

  return (
    <div className="relative min-h-[100dvh] overflow-hidden">
      <Skyline onTextCue={cueText} />

      <div className="home-col relative z-10" data-intro={textCued ? 'play' : 'wait'}>
        <header className="rise flex items-baseline justify-between mb-11 md:mb-12" style={{ '--i': 0 } as React.CSSProperties}>
          <Link href="/" className="home-name text-brand-text">
            Barna Marczali
          </Link>
          <nav aria-label="pages" className="flex items-baseline gap-4 text-[13px]">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
                className={`transition-colors duration-200 ${
                  pathname === item.href ? 'text-brand-text' : 'text-brand-text/75 hover:text-brand-text'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <a
              href={GITHUB}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-text/75 hover:text-brand-text transition-colors duration-200"
            >
              github
            </a>
            <ThemeToggle />
          </nav>
        </header>

        {children}
      </div>

      <p
        className={`absolute bottom-2 left-3 z-10 text-[11px] text-brand-text/50 transition-opacity duration-700 ${
          textCued ? 'opacity-100' : 'opacity-0'
        }`}
      >
        inspired by{' '}
        <a
          href={NIREK}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-brand-text/25 underline-offset-2 hover:text-brand-text hover:decoration-brand-text transition-colors duration-200"
        >
          Nirek Shetty
        </a>
      </p>

      <GuitarStrings open={strumOpen} onClose={() => setStrumOpen(false)} />
    </div>
  );
}
