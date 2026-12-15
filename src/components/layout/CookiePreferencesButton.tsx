"use client";

export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => {
        window.dispatchEvent(new Event("ibhan:open-cookie-preferences"));
      }}
      className="text-sm text-[#B8BDB3] underline decoration-[#8FA3B5]/60 underline-offset-4 transition-colors duration-150 hover:text-[#F5F3EE]"
    >
      Cookie preferences
    </button>
  );
}
