import './globals.css';
import type { Metadata } from 'next';
import {
  Homemade_Apple,
  JetBrains_Mono,
  Manrope,
  Nothing_You_Could_Do,
  Reenie_Beanie,
  Shadows_Into_Light,
} from 'next/font/google';
import { Analytics } from '@vercel/analytics/react';
import { HANDLE, NAME, SITE_URL } from '@/lib/data/profile';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
});

// Years, dates and the now-playing title are set in mono with tabular figures.
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['300', '400'],
  variable: '--font-mono',
  display: 'swap',
});

// The pens for the trip Polaroids' place titles, arrow and "me" (PENS in lib/data/photos.ts).
// Only the pen in use is preloaded: flip `preload` along with PEN. The others
// cost a few bytes of CSS and their files are never fetched.
const penA = Nothing_You_Could_Do({ subsets: ['latin'], weight: '400', variable: '--font-pen-a', display: 'swap', preload: false });
const penB = Homemade_Apple({ subsets: ['latin'], weight: '400', variable: '--font-pen-b', display: 'swap', preload: false });
const penC = Reenie_Beanie({ subsets: ['latin'], weight: '400', variable: '--font-pen-c', display: 'swap' });
const penD = Shadows_Into_Light({ subsets: ['latin'], weight: '400', variable: '--font-pen-d', display: 'swap', preload: false });
const pens = [penA, penB, penC, penD].map((font) => font.variable).join(' ');

/** What the browser tab and link previews call the home page. */
const SITE_TITLE = `${NAME} - Co-founder & CTO of Scouty`;

const description =
  'Barna Marczali. Co-founder & CTO of Scouty, creator marketing and UGC for the fastest-growing brands. Studying CS + Econ at Johns Hopkins.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // The home page's own address; /about and /music set their own.
  alternates: { canonical: '/' },
  // Google Search Console ownership of https://www.barnamarczali.com/.
  verification: { google: 'tEQN4LfjknTFHhLkv9J0YpVnRfV401vHG7rGdkHDaWo' },
  title: { default: SITE_TITLE, template: `%s · ${NAME}` },
  description,
  keywords: [NAME, 'Scouty', 'creator marketing', 'UGC', 'user-generated content', 'UGC creators', 'Johns Hopkins', 'Dayli', 'Budapest'],
  authors: [{ name: NAME, url: SITE_URL }],
  creator: NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  openGraph: {
    title: SITE_TITLE,
    description,
    type: 'profile',
    firstName: 'Barna',
    lastName: 'Marczali',
    username: HANDLE,
    siteName: NAME,
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description,
    creator: `@${HANDLE}`,
  },
  icons: {
    icon: '/personal_favicon.png',
  },
};

// Static string, no user input. Before first paint: light from 6am to 6pm on the
// visitor's clock, dark otherwise, unless they picked one with the toggle this visit.
const THEME_SCRIPT = `var h=new Date().getHours(),t=h>=6&&h<18?'light':'dark';try{var s=sessionStorage.getItem('theme');if(s==='light'||s==='dark')t=s}catch(e){}document.documentElement.dataset.theme=t`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme before first paint, so the server markup cannot know it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body
        className={`${manrope.variable} ${jetbrainsMono.variable} ${pens} font-sans min-h-screen bg-brand-bg text-brand-text`}
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
