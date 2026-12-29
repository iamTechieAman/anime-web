import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Copyright policy', 'Redirect to the corresponding information page.');

export default function DmcaLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
