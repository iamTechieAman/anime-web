import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Favorites', 'Your personal favorites.');

export default function FavoritesLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
