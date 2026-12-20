'use client';

import type { CSSProperties } from 'react';
import { InkLink } from '@/components/ink';
import VinylShelf, { type ShelfItem } from '@/components/music/VinylShelf';
import { APPLE_MUSIC_PROFILE, SOUNDCLOUD, playlists } from '@/lib/data/music';

const step = (i: number) => ({ '--i': i }) as CSSProperties;

const playlistItems: ShelfItem[] = playlists.map((p) => ({
  id: p.title,
  title: `${p.emoji} ${p.title}`,
  url: p.url,
  artwork: p.artwork,
}));

export default function MusicPage() {
  return (
    <main className="home-intro">
      <p className="rise" style={step(1)}>
        Records I keep coming back to. Pull one out to give it a spin.
      </p>

      <div className="rise mt-6" style={step(2)}>
        <VinylShelf items={playlistItems} label="my playlists" />
      </div>

      <p className="rise home-small mt-8 text-brand-text/80" style={step(3)}>
        Follow me on <InkLink href={APPLE_MUSIC_PROFILE}>Apple Music</InkLink>, or send me recs on{' '}
        <InkLink href={SOUNDCLOUD}>SoundCloud</InkLink>.
      </p>
    </main>
  );
}
