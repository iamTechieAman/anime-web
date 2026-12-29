import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Support', 'Redirect to the corresponding information page.');

export default function SupportLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
