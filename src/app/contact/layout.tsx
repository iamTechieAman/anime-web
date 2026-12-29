import { publicMetadata } from "@/lib/seo/site";

export const metadata = publicMetadata('/contact');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
