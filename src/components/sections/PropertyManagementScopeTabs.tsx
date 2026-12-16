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
          03 · Scope and costs
        </p>
        <h2 className="type-section mt-3 text-[#262924]">
          What is included and what costs extra
        </h2>
      </div>

      <div className="mt-6 mb-10 flex">
        <div
          role="group"
          aria-label="Choose a service"
          className="flex w-full flex-col rounded-[8px] border border-[#DDD9D0] bg-[#F5F3EE] p-1 sm:w-auto sm:flex-row"
        >
          <button
            type="button"
            aria-pressed={activeScope === "care"}
            onClick={() => setActiveScope("care")}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[6px] px-4 text-sm font-semibold transition-colors duration-150 ${
              activeScope === "care"
                ? "bg-[#262924] text-[#F5F3EE]"
                : "text-[#5C635A] hover:text-[#262924]"
            }`}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Property care</span>
          </button>
          <button
            type="button"
            aria-pressed={activeScope === "maintenance"}
            onClick={() => setActiveScope("maintenance")}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-[6px] px-4 text-sm font-semibold transition-colors duration-150 ${
              activeScope === "maintenance"
                ? "bg-[#262924] text-[#F5F3EE]"
                : "text-[#5C635A] hover:text-[#262924]"
            }`}
          >
            <Wrench className="h-4 w-4" aria-hidden="true" />
            <span>Maintenance and repairs</span>
          </button>
        </div>
      </div>

      <div hidden={activeScope !== "care"}>
        <ServiceTransparencyMatrix embedded matrix={propertyMatrix} />
      </div>
      <div hidden={activeScope !== "maintenance"}>
        <ServiceTransparencyMatrix embedded matrix={maintenanceMatrix} />
      </div>
    </div>
  );
}
