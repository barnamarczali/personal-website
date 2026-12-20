import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// The music page is a client component, so its metadata lives here.
export const metadata: Metadata = {
  title: 'Music',
  alternates: { canonical: '/music' },
};

export default function MusicLayout({ children }: { children: ReactNode }) {
  return children;
}
