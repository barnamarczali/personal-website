'use client';

import type { CSSProperties } from 'react';
import { Crest, HungaryFlag, InkLink, Place, ScoutyMark, UsFlag } from '@/components/ink';
import PolaroidStack from '@/components/PolaroidStack';
import { EMAIL } from '@/lib/data/socials';

const step = (i: number) => ({ '--i': i }) as CSSProperties;

export default function Home() {
  return (
    <main className="home-intro">
      <p className="rise" style={step(1)}>
        I&apos;m Co-founder &amp; CTO of{' '}
        <InkLink href="https://tryscouty.com" mark={<ScoutyMark />}>
          Scouty
        </InkLink>
        , revolutionizing creator marketing for the fastest-growing brands. Our team has reached{' '}
        <span className="text-brand-text">100M+ views</span> and <span className="text-brand-text">$1M ARR</span> in
        less than 6 months.
      </p>

      <p className="rise" style={step(2)}>
        I study CS + Econ at{' '}
        <InkLink href="https://en.wikipedia.org/wiki/Johns_Hopkins_University" mark={<Crest src="/logos/jhu-crest.png" />}>
          Johns Hopkins
        </InkLink>
        , and spent a semester doing engineering at{' '}
        <InkLink href="https://en.wikipedia.org/wiki/National_University_of_Singapore" mark={<Crest src="/logos/nus-crest.png" />}>
          NUS
        </InkLink>{' '}
        in Singapore. My last app, <InkLink href="https://www.dayli.social">Dayli</InkLink>, hit{' '}
        <span className="text-brand-text">20M+ views</span> and signed up 25%+ of the Hopkins campus in two months.
      </p>

      <p className="rise" style={step(3)}>
        Born and raised in <Place mark={<HungaryFlag />}>Budapest</Place>, building in the{' '}
        <Place mark={<UsFlag />}>USA</Place>.
      </p>

      <p className="rise home-small mt-6 text-brand-text/60" style={step(4)}>
        You can find me on <InkLink href="https://x.com/barnamarczali">X</InkLink> and{' '}
        <InkLink href="https://linkedin.com/in/barnamarczali">LinkedIn</InkLink>, or reach me via{' '}
        <InkLink href={`mailto:${EMAIL}`}>email</InkLink>.
      </p>

      <div className="rise polaroid-slot" style={step(5)}>
        <PolaroidStack />
      </div>
    </main>
  );
}
