import { MEDIA_ASSETS } from "@/config/media";
import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  tone?: "light" | "dark";
  variant?: "header" | "footer";
  className?: string;
}

/**
 * Official Ibhan Property Management vector SVG lockups.
 * - Desktop / Footer: full lockup (>= 136px wide, per minimum size guidelines)
 * - Mobile header: wordmark-only (>= 104px wide) so descriptor never drops below legible size
 */
export function BrandLogo({
  tone = "light",
  variant = "header",
  className = "",
}: BrandLogoProps) {
  const fullLogo =
    tone === "dark" ? MEDIA_ASSETS.logoDarkFull : MEDIA_ASSETS.logoLightFull;
  const wordmark =
    tone === "dark" ? MEDIA_ASSETS.wordmarkDark : MEDIA_ASSETS.wordmarkLight;

  if (variant === "footer") {
    return (
      <Link
        href="/"
        aria-label="Ibhan Property Management — Home"
        className={`inline-block shrink-0 focus-visible:outline-2 focus-visible:outline-[#8FA3B5] ${className}`}
      >
        <Image
          src={fullLogo.src}
          alt={fullLogo.alt}
          width={fullLogo.width}
          height={fullLogo.height}
          className="h-auto w-[160px] max-w-none"
          priority={false}
        />
      </Link>
    );
  }

  return (
    <Link
      href="/"
      aria-label="Ibhan Property Management — Home"
      className={`inline-flex shrink-0 items-center py-2 transition-opacity duration-150 hover:opacity-90 ${className}`}
    >
      {/* Mobile: wordmark-only at 104px wide */}
      <Image
        src={wordmark.src}
        alt={wordmark.alt}
        width={wordmark.width}
        height={wordmark.height}
        className="h-auto w-[104px] max-w-none shrink-0 sm:hidden"
        priority
      />
      {/* Tablet / Desktop: full lockup with clearspace */}
      <Image
        src={fullLogo.src}
        alt={fullLogo.alt}
        width={fullLogo.width}
        height={fullLogo.height}
        className="hidden h-auto w-[132px] max-w-none shrink-0 sm:block lg:w-[140px]"
        priority
      />
    </Link>
  );
}
