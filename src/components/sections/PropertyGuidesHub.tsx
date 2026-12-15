"use client";

import { GUIDE_CATEGORIES, type GuideSummary } from "@/lib/guides/types";
import { ArrowRight, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

interface PropertyGuidesHubProps {
  initialGuides: GuideSummary[];
}

export function PropertyGuidesHub({ initialGuides }: PropertyGuidesHubProps) {
  const [guides, setGuides] = useState<GuideSummary[]>(initialGuides);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [loadingList, setLoadingList] = useState(false);

  async function fetchFiltered(category: string, searchText: string) {
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (category && category !== "all") {
        params.set("category", category);
      }
      if (searchText.trim()) {
        params.set("q", searchText.trim());
      }
      const res = await fetch(`/api/guides?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok: boolean;
          guides: GuideSummary[];
        };
        if (data.ok) {
          setGuides(data.guides);
        }
      }
    } finally {
      setLoadingList(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 border-b border-[#DDD9D0] pb-6 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter owner guides by category"
          className="flex flex-wrap gap-2"
        >
          {GUIDE_CATEGORIES.map((cat) => {
            const selected = activeCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveCategory(cat.value);
                  void fetchFiltered(cat.value, query);
                }}
                className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-medium transition-colors duration-150 ${
                  selected
                    ? "border-[#262924] bg-[#262924] text-[#F5F3EE]"
                    : "border-[#D8D3C7] bg-[#FFFFFF] text-[#262924] hover:bg-[#EAE6DD]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchFiltered(activeCategory, query);
          }}
          className="flex w-full lg:w-auto lg:min-w-[300px]"
        >
          <label htmlFor="pm-guides-search" className="sr-only">
            Search owner guides
          </label>
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C635A]"
            />
            <input
              id="pm-guides-search"
              type="search"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                void fetchFiltered(activeCategory, next);
              }}
              placeholder="Search monsoon, rental, society..."
              className="h-12 w-full rounded-full border border-[#D8D3C7] bg-[#FFFFFF] pl-10 pr-4 text-base text-[#1E211D]"
            />
          </div>
        </form>
      </div>

      {loadingList ? (
        <p className="py-10 text-base text-[#5C635A]">Loading guides...</p>
      ) : guides.length === 0 ? (
        <div className="mt-8 rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-8">
          <h3 className="text-xl font-semibold text-[#262924]">
            No checklists matched that search.
          </h3>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveCategory("all");
              void fetchFiltered("all", "");
            }}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#262924] px-5 text-base font-semibold text-[#F5F3EE] transition-colors duration-150 hover:bg-[#3D5266]"
          >
            Show all guides
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {guides.map((guide) => (
              <Link
                key={guide.slug}
                href={`/blog/${guide.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] text-left transition-shadow duration-150 hover:shadow-[0_6px_16px_rgba(38,41,36,0.08)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE6DD]">
                  <Image
                    src={guide.coverImage}
                    alt={guide.coverAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex min-h-[24px] items-center rounded-full bg-[#EEF1F4] px-2.5 py-0.5 text-xs font-semibold text-[#3D5266]">
                        {guide.categoryLabel}
                      </span>
                      <span className="type-figure text-xs font-medium text-[#5C635A]">
                        {guide.readTimeMinutes} min
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-semibold leading-[1.35] text-[#262924]">
                      {guide.title}
                    </h3>
                  </div>

                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#3D5266] underline decoration-[#3D5266]/50 underline-offset-4 group-hover:decoration-[#3D5266]">
                    <span>Read checklist</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="flex justify-end">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#262924] underline decoration-[#5B7186]/60 underline-offset-4 hover:text-[#3D5266]"
            >
              <span>Read all articles in the Ibhan Blog</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
