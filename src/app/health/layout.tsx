import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Health', 'Private application utility.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
