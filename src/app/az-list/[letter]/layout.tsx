import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('A–Z list', 'Title listings.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
