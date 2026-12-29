import { publicMetadata } from "@/lib/seo/site";

export const metadata = publicMetadata('/genres');

export default function GenresLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
