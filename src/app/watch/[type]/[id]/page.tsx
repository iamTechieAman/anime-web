import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DetailsSkeleton } from "@/components/SkeletonLoader";
import { privateMetadata } from "@/lib/seo/site";
import WatchClient from "./WatchClient";

export const metadata = privateMetadata('Title details', 'Title details and personal activity.');

export default async function WatchPage({ params }: { params: Promise<{ type: string; id: string }> }) {
    const { type, id: rawId } = await params;
    if (!['movie', 'tv', 'anime', 'cartoon'].includes(type)) notFound();
    let id = rawId;
    if (rawId.includes(':')) {
        const expected = type === 'movie' || type === 'tv' ? new RegExp('^tmdb:'+type+':([1-9]\\d{0,9})$') : null;
        const match = expected?.exec(rawId);
        if (!match) notFound();
        id = match[1];
    }
    if (!id || id.length > 300 || /[\\/\x00-\x1f]/.test(id)) notFound();

    return (
        <Suspense fallback={<DetailsSkeleton />}>
            <WatchClient key={`${type}-${id}`} type={type} id={id} />
        </Suspense>
    );
}
