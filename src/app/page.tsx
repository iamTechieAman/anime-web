import { publicMetadata, buildWebsiteSchema } from "@/lib/seo/site";
import HomeClient from "./HomeClient";
import { safeJsonLd } from "@/lib/sanitizer";

export const metadata = publicMetadata('/');
const jsonLd = buildWebsiteSchema();

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <HomeClient />
    </>
  );
}
