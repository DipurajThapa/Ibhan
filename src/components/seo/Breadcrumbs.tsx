import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema, type Crumb } from "@/lib/seo/structuredData";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-[#5C635A]">
        {crumbs.map((crumb, index) => (
          <li key={crumb.label} className="inline-flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className="underline decoration-[#DDD9D0] underline-offset-4 transition-colors duration-150 hover:text-[#262924]"
              >
                {crumb.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-[#262924]">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd data={breadcrumbSchema(crumbs)} />
    </nav>
  );
}
