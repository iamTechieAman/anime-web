import type { MetadataRoute } from 'next/dist/types';
import { makeRobots } from '@/lib/seo/site';

export default function robots(): MetadataRoute.Robots {
  return makeRobots();
}
