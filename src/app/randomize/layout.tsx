import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Randomize', 'Random title selection.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
