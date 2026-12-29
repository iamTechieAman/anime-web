import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Upcoming releases', 'Redirect to the corresponding information page.');

export default function UpcomingLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
