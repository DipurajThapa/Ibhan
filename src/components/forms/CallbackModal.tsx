"use client";

import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { SITE_CONFIG } from "@/config/site";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

interface CallbackModalProps {
  open: boolean;
  onClose: () => void;
  sourcePage: string;
}

export function CallbackModal({ open, onClose, sourcePage }: CallbackModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="callback-modal-title"
      data-testid="callback-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1E211D]/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="max-h-[92dvh] w-full max-w-[580px] overflow-y-auto rounded-[16px] border border-[#DDD9D0] bg-[#FFFFFF] p-6 shadow-xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAE6DD] pb-4">
          <div>
            <p className="type-eyebrow text-[#3D5266]">Quick call back</p>
            <h2 id="callback-modal-title" className="mt-1 text-2xl font-semibold text-[#262924]">
              Talk to our Joka team
            </h2>
            <p className="mt-1 text-sm text-[#5C635A]">
              Leave your number and society. We reply within 2 working hours, Monday to Saturday.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close call back window"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DDD9D0] text-[#262924] hover:bg-[#F5F3EE]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5">
          <EnquiryForm
            id="modal-callback"
            endpoint="/api/callbacks"
            details={{ sourcePage: `modal:${sourcePage}` }}
            submitLabel="Request a call back"
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE6DD] pt-4 text-xs text-[#5C635A]">
          <span>
            Prefer to call directly?{" "}
            <a
              href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, "")}`}
              className="font-semibold text-[#3D5266] underline underline-offset-2"
            >
              {SITE_CONFIG.contactPhone}
            </a>
          </span>
          <Link
            href="/contact"
            onClick={onClose}
            className="font-semibold text-[#3D5266] underline underline-offset-2"
          >
            Open full contact page
          </Link>
        </div>
      </div>
    </div>
  );
}
