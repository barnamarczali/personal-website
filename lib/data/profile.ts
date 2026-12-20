import { APPLE_MUSIC_PROFILE, SOUNDCLOUD } from './music';
import { EMAIL, socials } from './socials';

/**
 * The facts behind the metadata, JSON-LD, /llms.txt and /about, kept in one place.
 * Every claim here is also visible on the home page or /about; keep it that way.
 */

/** The address Vercel serves; the bare domain redirects here. */
export const SITE_URL = 'https://www.barnamarczali.com';
export const NAME = 'Barna Marczali';
export const HANDLE = 'barnamarczali';

export const SCOUTY_URL = 'https://tryscouty.com';
export const DAYLI_URL = 'https://www.dayli.social';

const social = (name: string) => socials.find((s) => s.name === name)?.url ?? '';

export const PROFILES = {
  x: social('x'),
  linkedin: social('linkedin'),
  github: social('github'),
  appleMusic: APPLE_MUSIC_PROFILE,
  soundcloud: SOUNDCLOUD,
};

const WIKI = {
  jhu: 'https://en.wikipedia.org/wiki/Johns_Hopkins_University',
  nus: 'https://en.wikipedia.org/wiki/National_University_of_Singapore',
  budapest: 'https://en.wikipedia.org/wiki/Budapest',
  usa: 'https://en.wikipedia.org/wiki/United_States',
};

/** A run of answer text: plain, or a link. Rendered as links on /about and as plain text in JSON-LD. */
export type Segment = string | { text: string; href: string };
export type Faq = { question: string; answer: Segment[] };

export const plainText = (segments: Segment[]) =>
  segments.map((s) => (typeof s === 'string' ? s : s.text)).join('');

export const FAQ: Faq[] = [
  {
    question: 'Who is Barna Marczali?',
    answer: [
      'Barna Marczali is Co-founder & CTO of ',
      { text: 'Scouty', href: SCOUTY_URL },
      ', revolutionizing creator marketing for the fastest-growing brands. He studies CS + Econ at Johns Hopkins, spent a semester doing engineering at NUS in Singapore, and was born and raised in Budapest, building in the USA.',
    ],
  },
  {
    question: 'What is Scouty?',
    answer: [
      { text: 'Scouty', href: SCOUTY_URL },
      ' is revolutionizing creator marketing and UGC (user-generated content) for the fastest-growing brands. The team has reached 100M+ views and $1M ARR in less than 6 months.',
    ],
  },
  {
    question: 'Where does Barna Marczali study?',
    answer: [
      'He studies CS + Econ (computer science and economics) at ',
      { text: 'Johns Hopkins University', href: WIKI.jhu },
      ', and spent a semester doing engineering at ',
      { text: 'NUS', href: WIKI.nus },
      ', the National University of Singapore.',
    ],
  },
  {
    question: 'What was Dayli?',
    answer: [
      { text: 'Dayli', href: DAYLI_URL },
      " was Barna's last app. It hit 20M+ views and signed up 25%+ of the Hopkins campus in two months.",
    ],
  },
  {
    question: 'Where is Barna Marczali from?',
    answer: [
      'He was born and raised in ',
      { text: 'Budapest', href: WIKI.budapest },
      ', Hungary, and is building in the ',
      { text: 'USA', href: WIKI.usa },
      '.',
    ],
  },
  {
    question: 'How can I contact Barna Marczali?',
    answer: [
      'Email him at ',
      { text: EMAIL, href: `mailto:${EMAIL}` },
      ', or find him on ',
      { text: 'X', href: PROFILES.x },
      ', ',
      { text: 'LinkedIn', href: PROFILES.linkedin },
      ' and ',
      { text: 'GitHub', href: PROFILES.github },
      '. You can also follow him on ',
      { text: 'Apple Music', href: PROFILES.appleMusic },
      ', or send him music recs on ',
      { text: 'SoundCloud', href: PROFILES.soundcloud },
      '.',
    ],
  },
];

/** The one-paragraph answer to "who is he", reused as the Person description. */
export const SUMMARY = plainText(FAQ[0].answer);

/** Person and WebSite, on every page under the site chrome. */
export const SITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: NAME,
      publisher: { '@id': `${SITE_URL}/#person` },
    },
    {
      '@type': 'Person',
      '@id': `${SITE_URL}/#person`,
      name: NAME,
      givenName: 'Barna',
      familyName: 'Marczali',
      url: SITE_URL,
      email: `mailto:${EMAIL}`,
      description: SUMMARY,
      jobTitle: 'Co-founder & CTO',
      knowsAbout: ['Creator marketing', 'UGC', 'User-generated content', 'Software engineering'],
      worksFor: {
        '@type': 'Organization',
        name: 'Scouty',
        url: SCOUTY_URL,
        description: 'Creator marketing and UGC (user-generated content) for the fastest-growing brands.',
      },
      alumniOf: [
        { '@type': 'CollegeOrUniversity', name: 'Johns Hopkins University', sameAs: WIKI.jhu },
        { '@type': 'CollegeOrUniversity', name: 'National University of Singapore', sameAs: WIKI.nus },
      ],
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'US',
      },
      // The resolved profile URL, since the visible link is a share short-link to the same page.
      sameAs: [PROFILES.x, PROFILES.linkedin, PROFILES.github, PROFILES.appleMusic, 'https://soundcloud.com/barna-marczali'],
    },
  ],
};

/** FAQPage for /about; the answer text is exactly what the page shows. */
export const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  '@id': `${SITE_URL}/about#faq`,
  url: `${SITE_URL}/about`,
  about: { '@id': `${SITE_URL}/#person` },
  mainEntity: FAQ.map((f) => ({
    '@type': 'Question',
    name: f.question,
    acceptedAnswer: { '@type': 'Answer', text: plainText(f.answer) },
  })),
};
