import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Search', 'Search title information.');

export default function SearchLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
