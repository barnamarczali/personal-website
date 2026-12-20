import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/data/profile';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/about', '/music'].map((path) => ({ url: `${SITE_URL}${path}` }));
}
