import type { ReactNode } from 'react';
import SiteChrome from '@/components/SiteChrome';
import { JsonLd } from '@/components/JsonLd';
import { PROFILES, SITE_JSON_LD } from '@/lib/data/profile';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Without JavaScript nothing cues the text, so show it straight away. */}
      <noscript>
        <style>{'.rise{animation:none!important}.skyline canvas{opacity:1!important}'}</style>
      </noscript>
      <JsonLd data={SITE_JSON_LD} />
      {/* rel="me" ties this site to the same person's profiles; React hoists these into <head>. */}
      {Object.values(PROFILES).map((href) => (
        <link key={href} rel="me" href={href} />
      ))}
      <SiteChrome>{children}</SiteChrome>
    </>
  );
}
