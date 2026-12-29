import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DetailsSkeleton } from "@/components/SkeletonLoader";
import { privateMetadata } from "@/lib/seo/site";
import WatchClient from "../../watch/[type]/[id]/WatchClient";

export const metadata = privateMetadata('Animation details', 'Animation title information and personal activity.');

export default async function CartoonPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    if (!id || id.length > 300 || /[\\/\x00-\x1f]/.test(id)) notFound();

    return (
        <Suspense fallback={<DetailsSkeleton />}>
            <WatchClient key={`cartoon-${id}`} type="cartoon" id={id} />
        </Suspense>
    );
}
