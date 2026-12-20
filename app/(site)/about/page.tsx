import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { InkLink } from '@/components/ink';
import { JsonLd } from '@/components/JsonLd';
import { FAQ, FAQ_JSON_LD, HANDLE, NAME, type Segment } from '@/lib/data/profile';

const title = `About ${NAME}`;
const description =
  'Who Barna Marczali is, what Scouty is, where he studies, what Dayli was, where he is from and how to reach him.';
// A page that sets openGraph drops the root's file-based card, so point back at it.
const image = { url: '/opengraph-image', width: 1200, height: 630, alt: NAME };

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/about' },
  openGraph: {
    title,
    description,
    url: '/about',
    type: 'profile',
    firstName: 'Barna',
    lastName: 'Marczali',
    username: HANDLE,
    siteName: NAME,
    images: [image],
  },
  twitter: { card: 'summary_large_image', title, description, creator: `@${HANDLE}`, images: [image] },
};

const step = (i: number) => ({ '--i': i }) as CSSProperties;

function Answer({ segments }: { segments: Segment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        typeof s === 'string' ? (
          s
        ) : (
          <InkLink key={i} href={s.href}>
            {s.text}
          </InkLink>
        )
      )}
    </>
  );
}

/** Not in the nav, but in the sitemap: plain answers to what people search for. */
export default function AboutPage() {
  return (
    <main className="home-intro">
      <JsonLd data={FAQ_JSON_LD} />
      <h1 className="rise font-medium text-brand-text" style={step(1)}>
        {title}
      </h1>
      {FAQ.map((f, i) => (
        <section key={f.question} className="rise mt-6" style={step(i + 2)}>
          <h2 className="font-medium text-brand-text">{f.question}</h2>
          <p className="mt-1 text-brand-text/80">
            <Answer segments={f.answer} />
          </p>
        </section>
      ))}
    </main>
  );
}
