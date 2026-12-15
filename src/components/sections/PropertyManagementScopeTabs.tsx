"use client";

import { ServiceTransparencyMatrix } from "@/components/sections/ServiceTransparencyMatrix";
import type { ServiceMatrixSection } from "@/data/services";
import { Home, Wrench } from "lucide-react";
import { useState } from "react";

interface PropertyManagementScopeTabsProps {
  propertyMatrix: ServiceMatrixSection;
  maintenanceMatrix: ServiceMatrixSection;
}

export function PropertyManagementScopeTabs({
  propertyMatrix,
  maintenanceMatrix,
}: PropertyManagementScopeTabsProps) {
  const [activeScope, setActiveScope] = useState<"care" | "maintenance">("care");

  return (
    <div>
      <div>
        <p className="type-eyebrow text-[#3D5266]">
          03 · Scope &amp; Extra Costs
        </p>
        <h2 className="type-section mt-3 text-[#262924]">
          What is included and what costs extra
        </h2>
      </div>

      <div className="mt-6 mb-10 flex">
        <div
          role="tablist"
          aria-label="Service transparency scope"
          className="inline-flex shrink-0 rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeScope === "care"}
            onClick={() => setActiveScope("care")}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[6px] px-4 text-sm font-semibold transition-colors duration-150 ${
              activeScope === "care"
                ? "bg-[#262924] text-[#F5F3EE]"
                : "text-[#5C635A] hover:text-[#262924]"
            }`}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Property Care Scope</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeScope === "maintenance"}
            onClick={() => setActiveScope("maintenance")}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[6px] px-4 text-sm font-semibold transition-colors duration-150 ${
              activeScope === "maintenance"
                ? "bg-[#262924] text-[#F5F3EE]"
                : "text-[#5C635A] hover:text-[#262924]"
            }`}
          >
            <Wrench className="h-4 w-4" aria-hidden="true" />
            <span>Maintenance &amp; Repair Scope</span>
          </button>
        </div>
      </div>

      <ServiceTransparencyMatrix
        embedded
        matrix={activeScope === "care" ? propertyMatrix : maintenanceMatrix}
      />
    </div>
  );
}
