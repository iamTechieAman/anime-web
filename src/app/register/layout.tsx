import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Register', 'Create your account.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
