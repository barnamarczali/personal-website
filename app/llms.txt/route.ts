import { DAYLI_URL, FAQ, NAME, PROFILES, SCOUTY_URL, SITE_URL, SUMMARY, plainText } from '@/lib/data/profile';
import { EMAIL } from '@/lib/data/socials';

export const dynamic = 'force-static';

/** A plain-markdown profile for AI crawlers (llmstxt.org). Same facts as /about. */
const body = `# ${NAME}

> ${SUMMARY}

## Work

- [Scouty](${SCOUTY_URL}): creator marketing and UGC (user-generated content) for the fastest-growing brands. The team has reached 100M+ views and $1M ARR in less than 6 months.
- [Dayli](${DAYLI_URL}): his last app. 20M+ views; signed up 25%+ of the Hopkins campus in two months.

## Pages

- [Home](${SITE_URL}/): a short intro
- [About](${SITE_URL}/about): questions and answers about him
- [Music](${SITE_URL}/music): records and playlists he keeps coming back to

## Questions

${FAQ.map((f) => `### ${f.question}\n\n${plainText(f.answer)}`).join('\n\n')}

## Contact

- Email: ${EMAIL}
- [X](${PROFILES.x})
- [LinkedIn](${PROFILES.linkedin})
- [GitHub](${PROFILES.github})
- [Apple Music](${PROFILES.appleMusic})
- [SoundCloud](${PROFILES.soundcloud})
`;

export function GET() {
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
