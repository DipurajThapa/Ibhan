"use client";

import type { RentalListing } from "@/lib/repositories/rentalListingsRepository";
import { ArrowRight, CheckCircle2, Home, MapPin, ShieldCheck, SlidersHorizontal } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

interface RentalDiscoveryClientProps {
  listings: RentalListing[];
}

function parseMaintenanceAmount(raw: string): number {
  const match = (raw || "").replace(/,/g, "").match(/\d+/);
  return match ? Number(match[0]) : 0;
}

export function RentalDiscoveryClient({ listings }: RentalDiscoveryClientProps) {
  const [society, setSociety] = useState("all");
  const [config, setConfig] = useState("all");
  const [furnishing, setFurnishing] = useState("all");
  const [maxBudget, setMaxBudget] = useState("all");

  const societies = useMemo(
    () => Array.from(new Set(listings.map((l) => l.society))).sort(),
    [listings]
  );
  const configs = useMemo(
    () => Array.from(new Set(listings.map((l) => l.configuration))).sort(),
    [listings]
  );

  const filtered = useMemo(() => {
    return listings.filter((item) => {
      if (society !== "all" && item.society !== society) return false;
      if (config !== "all" && item.configuration !== config) return false;
      if (furnishing !== "all" && item.furnishing !== furnishing) return false;
      if (maxBudget !== "all") {
        const cap = Number(maxBudget);
        const total = item.monthlyRent + parseMaintenanceAmount(item.maintenanceCharges);
        if (total > cap) return false;
      }
      return true;
    });
  }, [listings, society, config, furnishing, maxBudget]);

  const hasActiveFilters =
    society !== "all" || config !== "all" || furnishing !== "all" || maxBudget !== "all";

  if (listings.length === 0) {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-6 sm:p-8 lg:col-span-7">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF0F2] text-[#3D5266]">
              <Home className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-xl font-semibold text-[#262924]">
                No verified flats are open for immediate viewing today
              </h3>
              <p className="mt-2 text-base leading-[1.65] text-[#5C635A]">
                Rather than showing outdated or unverified listings, we notify
                registered prospective tenants as soon as a verified 2 or 3 BHK
                flat in Godrej Se7en, DTC Southern Heights, PS The 102 or
                Diamond Park becomes available.
              </p>
              <Link href="#enquire" className="btn btn-dark mt-5">
                <span>Get priority viewing alerts</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-5">
          <h3 className="text-lg font-semibold text-[#262924]">
            What you can expect when renting through Ibhan
          </h3>
          <ul className="mt-4 space-y-3 text-sm leading-[1.6] text-[#1E211D]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
              <span>You sign directly with the verified flat owner and pay rent straight to their bank account.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
              <span>Move-in photo inventory and society NOC handled cleanly</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6248]" aria-hidden="true" />
              <span>Resident Portal login for tracked repair requests during your stay</span>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Interactive Tenant Filter Bar */}
      <div className="rounded-[12px] border border-[#DDD9D0] bg-[#F5F3EE] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#262924]">
            <SlidersHorizontal className="h-4 w-4 text-[#3D5266]" aria-hidden="true" />
            <span>Filter verified homes ({filtered.length} of {listings.length})</span>
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSociety("all");
                setConfig("all");
                setFurnishing("all");
                setMaxBudget("all");
              }}
              className="text-xs font-semibold text-[#3D5266] underline"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by society"
            value={society}
            onChange={(e) => setSociety(e.target.value)}
            className="field min-h-[42px] bg-[#FFFFFF] text-sm"
          >
            <option value="all">All Joka societies</option>
            {societies.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by configuration"
            value={config}
            onChange={(e) => setConfig(e.target.value)}
            className="field min-h-[42px] bg-[#FFFFFF] text-sm"
          >
            <option value="all">Any size (BHK)</option>
            {configs.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by furnishing"
            value={furnishing}
            onChange={(e) => setFurnishing(e.target.value)}
            className="field min-h-[42px] bg-[#FFFFFF] text-sm"
          >
            <option value="all">Any furnishing</option>
            <option value="fully-furnished">Fully furnished</option>
            <option value="semi-furnished">Semi furnished</option>
            <option value="unfurnished">Unfurnished</option>
          </select>

          <select
            aria-label="Filter by monthly budget"
            value={maxBudget}
            onChange={(e) => setMaxBudget(e.target.value)}
            className="field min-h-[42px] bg-[#FFFFFF] text-sm"
          >
            <option value="all">Any monthly budget</option>
            <option value="25000">Up to ₹25,000 / mo</option>
            <option value="32000">Up to ₹32,000 / mo</option>
            <option value="40000">Up to ₹40,000 / mo</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] p-7 text-center">
          <h3 className="text-lg font-semibold text-[#262924]">
            No published flats match those exact filters right now
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[#5C635A]">
            New owner-verified flats open regularly in Joka. Share your budget and move-in date below and our rentals coordinator will alert you first.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSociety("all");
                setConfig("all");
                setFurnishing("all");
                setMaxBudget("all");
              }}
              className="btn btn-outline"
            >
              Show all available homes
            </button>
            <Link href="#enquire" className="btn btn-dark">
              <span>Register my requirement</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const cover = item.photos[0];
            const maint = parseMaintenanceAmount(item.maintenanceCharges);
            const totalMonthly = item.monthlyRent + maint;
            return (
              <article
                key={item.slug}
                data-testid={`rental-card-${item.slug}`}
                className="flex flex-col overflow-hidden rounded-[12px] border border-[#DDD9D0] bg-[#FFFFFF] transition-shadow hover:shadow-sm"
              >
                <Link
                  href={`/rentals/${item.slug}`}
                  className="relative aspect-[16/10] w-full bg-[#EAE6DD]"
                >
                  {cover ? (
                    <Image
                      src={cover.src}
                      alt={cover.alt}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[#5C635A]">
                      Verified Joka Rental
                    </div>
                  )}
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FFFFFF]/95 px-2.5 py-1 text-xs font-semibold text-[#2F6248] shadow-xs">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Owner verified
                  </span>
                </Link>
                <div className="flex flex-1 flex-col p-6">
                  <p className="type-eyebrow text-[#3D5266]">
                    {item.configuration} · {item.furnishing.replace("-", " ")}
                  </p>
                  <h3 className="mt-1.5 text-xl font-semibold text-[#262924]">
                    <Link href={`/rentals/${item.slug}`} className="hover:text-[#3D5266]">
                      {item.title}
                    </Link>
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#5C635A]">
                    <MapPin className="h-4 w-4 shrink-0 text-[#3D5266]" aria-hidden="true" />
                    <span>{item.locality}</span>
                  </p>
                  <div className="mt-4 space-y-1 border-t border-[#EAE6DD] pt-4">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="type-figure text-2xl font-bold text-[#262924]">
                          ₹{item.monthlyRent.toLocaleString("en-IN")}
                        </span>
                        <span className="text-sm text-[#5C635A]"> / month</span>
                      </div>
                      {item.areaSqft > 0 && (
                        <span className="type-figure text-sm text-[#5C635A]">
                          {item.areaSqft} sq ft
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5C635A]">
                      {maint > 0
                        ? `Est. ₹${totalMonthly.toLocaleString("en-IN")}/mo incl. society charges`
                        : "Society charges confirmed on enquiry"}{" "}
                      · {item.availableFrom || "Immediate"}
                    </p>
                  </div>
                  <div className="mt-auto pt-5">
                    <Link href={`/rentals/${item.slug}`} className="btn btn-dark w-full">
                      <span>View flat &amp; book visit</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
