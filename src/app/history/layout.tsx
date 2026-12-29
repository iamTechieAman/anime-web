import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('History', 'Your personal viewing activity.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
