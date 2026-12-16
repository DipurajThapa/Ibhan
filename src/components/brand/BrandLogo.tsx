import Image from "next/image";
import Link from "next/link";

const LOGOS = {
  logoDarkFull: {
    src: "/brand/ibhan_logo_dark.svg",
    alt: "Ibhan Property Management",
    width: 1237,
    height: 567,
  },
  logoLightFull: {
    src: "/brand/ibhan_logo_light.svg",
    alt: "Ibhan Property Management",
    width: 1237,
    height: 567,
  },
  wordmarkDark: {
    src: "/brand/ibhan_wordmark_dark.svg",
    alt: "Ibhan Property Management",
    width: 1237,
    height: 437,
  },
  wordmarkLight: {
    src: "/brand/ibhan_wordmark_light.svg",
    alt: "Ibhan Property Management",
    width: 1237,
    height: 437,
  },
};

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
    tone === "dark" ? LOGOS.logoDarkFull : LOGOS.logoLightFull;
  const wordmark =
    tone === "dark" ? LOGOS.wordmarkDark : LOGOS.wordmarkLight;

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
