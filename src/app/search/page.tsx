import { privateMetadata } from "@/lib/seo/site";
import SearchClient from "./SearchClient";

export const metadata = privateMetadata('Search', 'Search title information.');

export default function SearchPage() {
  return <SearchClient />;
}
