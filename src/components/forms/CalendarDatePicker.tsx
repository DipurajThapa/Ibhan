"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

interface CalendarDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextDate: string) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function CalendarDatePicker({ value, onChange }: CalendarDatePickerProps) {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const initialDate = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayStr;
  const [viewYear, setViewYear] = useState(() => Number(initialDate.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(initialDate.slice(5, 7)) - 1);

  const monthLabel = useMemo(() => {
    const d = new Date(Date.UTC(viewYear, viewMonth, 1));
    return d.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  }, [viewYear, viewMonth]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    // Monday-first offset: Sun (0) -> 6, Mon (1) -> 0 ... Sat (6) -> 5
    const startOffset = (first.getUTCDay() + 6) % 7;
    const result: Array<{ key: string; day: number | null; disabled: boolean; isSunday: boolean }> =
      [];
    for (let i = 0; i < startOffset; i++) {
      result.push({ key: `pad-${i}`, day: null, disabled: true, isSunday: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = toDateKey(viewYear, viewMonth, day);
      const dow = new Date(Date.UTC(viewYear, viewMonth, day)).getUTCDay();
      const isSunday = dow === 0;
      const disabled = isSunday || dateStr < todayStr;
      result.push({ key: dateStr, day, disabled, isSunday });
    }
    return result;
  }, [viewYear, viewMonth, todayStr]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  return (
    <div className="rounded-[10px] border border-[#DDD9D0] bg-[#FFFFFF] p-3.5">
      <div className="flex items-center justify-between pb-2.5">
        <button
          type="button"
          aria-label="Previous month"
          onClick={prevMonth}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DDD9D0] text-[#262924] hover:bg-[#F5F3EE]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="text-sm font-semibold text-[#262924]">{monthLabel}</p>
        <button
          type="button"
          aria-label="Next month"
          onClick={nextMonth}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#DDD9D0] text-[#262924] hover:bg-[#F5F3EE]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-[#5C635A]">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          if (cell.day === null) {
            return <div key={cell.key} className="h-9" />;
          }
          const selected = cell.key === value;
          return (
            <button
              key={cell.key}
              type="button"
              disabled={cell.disabled}
              onClick={() => onChange(cell.key)}
              aria-pressed={selected}
              className={`type-figure flex h-9 items-center justify-center rounded-[8px] text-sm font-medium transition-colors ${
                selected
                  ? "bg-[#262924] font-semibold text-[#FFFFFF]"
                  : cell.disabled
                    ? "cursor-not-allowed text-[#B8BDB3] line-through"
                    : "text-[#1E211D] hover:bg-[#EAE6DD]"
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 border-t border-[#EAE6DD] pt-2 text-xs text-[#5C635A]">
        Visits and calls run Monday to Saturday (Sundays closed).
      </p>
    </div>
  );
}
