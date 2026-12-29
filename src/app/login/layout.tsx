import { privateMetadata } from "@/lib/seo/site";

export const metadata = privateMetadata('Sign in', 'Sign in to your account.');

export default function Layout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
