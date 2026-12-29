import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Genre list', 'Title listings.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
