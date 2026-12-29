import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Profile', 'Manage your profile.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
