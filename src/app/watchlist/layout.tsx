import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Watchlist', 'Your personal list.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
