"use client";

import { MEDIA_ASSETS } from "@/config/media";
import { HOME_PILLARS } from "@/data/services";
import { Camera, Check, FileCheck2, ReceiptText } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

const STATEMENT_ROWS = [
  { item: "Rent paid straight to you by the tenant", date: "5 March 2026", amount: "28,500.00" },
  { item: "Kitchen tap repair", date: "12 March 2026", amount: "1,850.00" },
  { item: "Management fee", date: "31 March 2026", amount: "2,850.00" },
] as const;

const PROOF_TABS = [
  { id: "visit", label: "Photo visit log", icon: Camera },
  { id: "quote", label: "Repair quote", icon: FileCheck2 },
  { id: "statement", label: "Monthly statement", icon: ReceiptText },
] as const;

export function EditorialStatement() {
  const [activeTab, setActiveTab] =
    useState<(typeof PROOF_TABS)[number]["id"]>("visit");

  return (
    <section className="bg-[#262924] py-16 text-[#F5F3EE] sm:py-24 lg:py-28">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-10">
        <div>
          <p className="type-eyebrow text-[#8FA3B5]">Sample reports</p>
          <h2 className="type-section mt-3 text-[#F5F3EE]">
            What you receive every month
          </h2>
          <p className="measure-prose mt-3 text-base leading-[1.65] text-[#B8BDB3]">
            Dated photos from each visit, a written quote before money is spent,
            and a one-page statement. These samples show the format.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
          <div
            role="group"
            aria-label="Preview owner proof formats"
            className="flex flex-col gap-3 lg:col-span-4"
          >
            {PROOF_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[52px] items-center gap-3 rounded-[8px] border px-4 text-left text-base font-medium transition-colors duration-150 ${
                    selected
                      ? "border-[#E09F3E] bg-[#2F332D] text-[#F5F3EE]"
                      : "border-[#444A41] bg-transparent text-[#B8BDB3] hover:bg-[#2F332D]/60 hover:text-[#F5F3EE]"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      selected ? "text-[#E09F3E]" : "text-[#8FA3B5]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            <div
              data-testid="owner-proof-panel"
              className="overflow-hidden rounded-[12px] border border-[#444A41] bg-[#FFFFFF] text-[#1E211D]"
            >
              {activeTab === "visit" && (
                <div className="grid sm:grid-cols-12">
                  <div className="relative aspect-[4/3] bg-[#EAE6DD] sm:col-span-6 sm:aspect-auto sm:min-h-[260px]">
                    <Image
                      src={MEDIA_ASSETS.proofVisitInspection.src}
                      alt={MEDIA_ASSETS.proofVisitInspection.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, 40vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-6 sm:col-span-6 sm:p-7">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-eyebrow text-[#3D5266]">
                        Illustrative Visit
                      </span>
                      <span className="inline-flex min-h-[24px] items-center gap-1 rounded-full bg-[#ECF2EE] px-2.5 py-0.5 text-xs font-semibold text-[#2F6248]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Logged
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-semibold text-[#262924]">
                      Godrej Se7en · Vacant Check
                    </h3>
                    <ul className="mt-4 space-y-2.5 border-t border-[#DDD9D0] pt-4 text-sm text-[#1E211D]">
                      <li className="flex items-center gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 text-[#2F6248]"
                          aria-hidden="true"
                        />
                        <span>All windows opened and rooms aired</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 text-[#2F6248]"
                          aria-hidden="true"
                        />
                        <span>Taps &amp; balcony drains flushed clear</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check
                          className="h-4 w-4 shrink-0 text-[#2F6248]"
                          aria-hidden="true"
                        />
                        <span>Electricity meter photographed and shared</span>
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {activeTab === "quote" && (
                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD9D0] pb-4">
                    <div>
                      <p className="type-eyebrow text-[#3D5266]">
                        Illustrative Written Quote
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-[#262924]">
                        DTC Southern Heights · Bathroom Angle Valve
                      </h3>
                    </div>
                    <span className="inline-flex min-h-[24px] items-center rounded-full bg-[#FAF2EA] px-3 py-0.5 text-xs font-semibold text-[#7A4B0E]">
                      Awaiting owner yes
                    </span>
                  </div>

                  <div className="mt-4 divide-y divide-[#DDD9D0] text-base">
                    <div className="flex items-center justify-between py-2.5">
                      <span>Heavy brass angle valve replacement (part)</span>
                      <span className="type-figure font-medium text-[#262924]">
                        ₹1,150.00
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span>Plumber visit and fitting supervision</span>
                      <span className="type-figure font-medium text-[#262924]">
                        ₹700.00
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between border-t border-[#767D73] pt-3">
                    <span className="text-sm font-medium text-[#5C635A]">
                      Total quoted (starts only after your approval)
                    </span>
                    <span className="type-figure text-2xl font-semibold text-[#262924]">
                      ₹1,850.00
                    </span>
                  </div>
                </div>
              )}

              {activeTab === "statement" && (
                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD9D0] pb-3">
                    <div>
                      <p className="type-eyebrow text-[#3D5266]">
                        Sample statement
                      </p>
                      <h3 className="mt-1 text-xl font-semibold text-[#262924]">
                        March 2026 · PS The 102, Joka
                      </h3>
                    </div>
                    <span className="inline-flex min-h-[24px] items-center rounded-full bg-[#ECF2EE] px-3 py-0.5 text-xs font-semibold text-[#2F6248]">
                      Photos attached
                    </span>
                  </div>

                  <div className="mt-2 divide-y divide-[#DDD9D0] text-sm sm:text-base">
                    {STATEMENT_ROWS.map((row) => (
                      <div
                        key={row.item}
                        className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-2.5"
                      >
                        <span className="text-[#1E211D]">{row.item}</span>
                        <span className="type-figure text-xs text-[#5C635A] sm:text-sm">
                          {row.date}
                        </span>
                        <span className="type-figure text-right font-medium text-[#262924]">
                          {row.amount}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-baseline justify-between border-t border-[#767D73] pt-3">
                    <span className="text-sm font-medium text-[#5C635A]">
                      Repair and fee to pay Ibhan (sample figures, not our price list)
                    </span>
                    <span className="type-figure text-2xl font-semibold text-[#262924]">
                      ₹4,700.00
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-8 border-t border-[#444A41] pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {HOME_PILLARS.map((pillar) => (
            <div key={pillar.title} className="space-y-2">
              <p className="type-eyebrow text-[#E09F3E]">{pillar.label}</p>
              <h3 className="text-xl font-semibold text-[#F5F3EE]">
                {pillar.title}
              </h3>
              <p className="text-base leading-[1.6] text-[#B8BDB3]">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
