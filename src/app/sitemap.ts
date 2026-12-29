import type { MetadataRoute } from 'next/dist/types';
import { makeSitemap } from '@/lib/seo/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return makeSitemap();
}
