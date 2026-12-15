export interface MediaAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/**
 * Centralized photography and brand mark registry.
 * Replace any photo entry 1-to-1 when commissioned Joka property photography is ready.
 */
export const MEDIA_ASSETS = {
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
  heroEditorialInterior: {
    src: "/images/hero-editorial-interior.jpg",
    alt: "Sunlit contemporary Joka apartment living room opening onto a palm-lined balcony terrace",
    width: 1408,
    height: 768,
  },
  heroArchitectural: {
    src: "/images/hero-joka-architectural.jpg",
    alt: "Contemporary gated residential apartment towers and landscaped courtyard in Joka, Kolkata",
    width: 1408,
    height: 768,
  },
  heroResidence: {
    src: "/images/hero-residence.jpg",
    alt: "Mid-rise residential apartment building surrounded by trees in Joka, South Kolkata",
    width: 1408,
    height: 768,
  },
  communityTowers: {
    src: "/images/joka-community-towers.jpg",
    alt: "Godrej Se7en and gated residential towers with palm walkways in Joka",
    width: 1408,
    height: 768,
  },
  dtcTowers: {
    src: "/images/dtc-southern-heights.jpg",
    alt: "DTC Southern Heights style modern residential towers and tree-lined driveway in Joka",
    width: 1200,
    height: 900,
  },
  psThe102: {
    src: "/images/ps-the-102.jpg",
    alt: "PS The 102 style landscaped residential clubhouse and arrival courtyard in Joka",
    width: 1200,
    height: 900,
  },
  independentHome: {
    src: "/images/joka-independent-home.jpg",
    alt: "Independent two-storey South Kolkata family home with shaded veranda in Joka",
    width: 1200,
    height: 900,
  },
  plumbingDetail: {
    src: "/images/joka-plumbing-detail.jpg",
    alt: "Dry stone utility balcony sill and sealed plumbing shutoff valves after monsoon inspection",
    width: 1200,
    height: 900,
  },
  inspectionCare: {
    src: "/images/joka-inspection-care.jpg",
    alt: "Bright move-in-ready 3 BHK apartment interior in Joka after inspection",
    width: 1408,
    height: 768,
  },
  monsoonBalcony: {
    src: "/images/joka-monsoon-balcony.jpg",
    alt: "Clean residential balcony floor tiles and cleared drain outlet prepared for monsoon",
    width: 1408,
    height: 768,
  },
  vacantCare: {
    src: "/images/card-vacant-care.jpg",
    alt: "Clean, sunlit unfurnished apartment living room ready for scheduled vacant care",
    width: 896,
    height: 1152,
  },
  occupiedCare: {
    src: "/images/card-occupied-care.jpg",
    alt: "Warm, lived-in apartment living and dining room with natural window light",
    width: 896,
    height: 1152,
  },
  rentalManagement: {
    src: "/images/card-rental-management.jpg",
    alt: "Residential apartment entrance lobby and courtyard with stone and timber finishes",
    width: 896,
    height: 1152,
  },
  maintenance: {
    src: "/images/card-maintenance.jpg",
    alt: "Well-maintained residential balcony with stone parapet, exterior wall sconce, and planters",
    width: 896,
    height: 1152,
  },
  featureManagement: {
    src: "/images/feature-management.jpg",
    alt: "Calm residential consultation space with dark stone wall and timber table",
    width: 1408,
    height: 768,
  },
  proofVisitInspection: {
    src: "/images/proof-visit-inspection.jpg",
    alt: "Daylight apartment room with sliding balcony doors opened wide onto Joka palms during an inspection visit",
    width: 1200,
    height: 900,
  },
  pmVacantAiring: {
    src: "/images/pm-vacant-airing.jpg",
    alt: "Spotless unfurnished Kolkata apartment room with casement windows opened onto greenery during vacant airing",
    width: 1408,
    height: 768,
  },
  pmOccupiedVeranda: {
    src: "/images/pm-occupied-veranda.jpg",
    alt: "Warm lived-in South Kolkata family dining room and shaded veranda with potted indoor palms",
    width: 1408,
    height: 768,
  },
  blogRentalReadiness: {
    src: "/images/blog-rental-readiness.jpg",
    alt: "Oak entry console with flat keys and plain linen handover folder in morning light",
    width: 1408,
    height: 768,
  },
  blogRemoteOwnership: {
    src: "/images/blog-remote-ownership.jpg",
    alt: "Sunlit timber table beside wide apartment windows with a plain property portfolio binder and cup of tea",
    width: 1408,
    height: 768,
  },
  blogSocietyEntry: {
    src: "/images/blog-society-entry.jpg",
    alt: "Gated residential society arrival driveway and warm limestone entrance pergola in Joka",
    width: 1408,
    height: 768,
  },
} as const satisfies Record<string, MediaAsset>;

export const BLOG_COVER_LIBRARY = [
  { label: "Rental Readiness Keys & Folder", src: "/images/blog-rental-readiness.jpg" },
  { label: "Joka Monsoon Balcony & Drain Care", src: "/images/joka-monsoon-balcony.jpg" },
  { label: "Remote Ownership Portfolio Desk", src: "/images/blog-remote-ownership.jpg" },
  { label: "Gated Society Arrival Pergola", src: "/images/blog-society-entry.jpg" },
  { label: "Vacant Flat Care Window Airing", src: "/images/pm-vacant-airing.jpg" },
  { label: "Occupied Family Dining Veranda", src: "/images/pm-occupied-veranda.jpg" },
  { label: "Plumbing & Utility Sill Inspection", src: "/images/joka-plumbing-detail.jpg" },
  { label: "Residential Balcony Upkeep", src: "/images/card-maintenance.jpg" },
] as const;
