import { publicMetadata } from "@/lib/seo/site";
import DiscoverClient from "./DiscoverClient";

export const metadata = publicMetadata('/discover');

export default function DiscoverPage() {
  return <DiscoverClient />;
}
