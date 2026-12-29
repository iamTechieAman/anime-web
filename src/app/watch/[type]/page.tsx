import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Title link', 'Legacy title link.');

interface PageProps {
    params: Promise<{ type: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CATEGORY_DESTINATIONS: Record<string, string> = {
    movie: '/browse?type=movie',
    movies: '/browse?type=movie',
    tv: '/browse?type=tv',
    anime: '/browse?type=anime',
    cartoon: '/browse?type=tv&genre_id=16',
    cartoons: '/browse?type=tv&genre_id=16',
};

export default async function WatchSlugPage({ params, searchParams }: PageProps) {
    const { type: slug } = await params;
    const category = CATEGORY_DESTINATIONS[slug.toLowerCase()];
    if (Object.hasOwn(CATEGORY_DESTINATIONS, slug.toLowerCase()) && category) redirect(category);

    const cleanId = slug.split(':').pop() || '';
    if (!cleanId || cleanId.length > 300 || /[\\/\x00-\x1f]/.test(cleanId)) notFound();

    // Numeric IDs collide across providers. Do not guess or redirect to a different title.
    const match = /^(?:tmdb:(movie|tv)|anime:al):(\d+)$/.exec(slug);
    if (!match) return <section className="max-w-xl mx-auto p-6 space-y-4"><h1 className="text-2xl font-bold">Unverified legacy link</h1><p className="text-zinc-300">This link has no confirmed title and media type. Search for the title again to open the correct catalog entry.</p><Link className="inline-block rounded-xl bg-accent text-white px-4 py-2" href="/search">Search catalog</Link></section>;
    const targetType = match[1] || 'anime';
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
        if (Array.isArray(value)) value.forEach(item => query.append(key, item));
        else if (value !== undefined) query.append(key, value);
    }
    const queryString = query.toString();
    redirect(`/watch/${targetType}/${encodeURIComponent(cleanId)}${queryString ? '?' + queryString : ''}`);
}
