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
    alt: "Sunlit living room with a curved sofa and glass doors open to a palm-lined terrace",
    width: 1408,
    height: 768,
  },
  heroArchitectural: {
    src: "/images/hero-joka-architectural.jpg",
    alt: "Residential apartment towers around a landscaped courtyard",
    width: 1408,
    height: 768,
  },
  heroResidence: {
    src: "/images/hero-residence.jpg",
    alt: "Mid-rise apartment building surrounded by trees",
    width: 1408,
    height: 768,
  },
  communityTowers: {
    src: "/images/joka-community-towers.jpg",
    alt: "Gated residential towers with a palm-lined walkway",
    width: 1408,
    height: 768,
  },
  dtcTowers: {
    src: "/images/dtc-southern-heights.jpg",
    alt: "Modern residential towers beside a tree-lined driveway",
    width: 1200,
    height: 900,
  },
  psThe102: {
    src: "/images/ps-the-102.jpg",
    alt: "Residential clubhouse with a landscaped arrival courtyard",
    width: 1200,
    height: 900,
  },
  independentHome: {
    src: "/images/joka-independent-home.jpg",
    alt: "Two-storey family house with a shaded veranda and garden",
    width: 1200,
    height: 900,
  },
  plumbingDetail: {
    src: "/images/joka-plumbing-detail.jpg",
    alt: "Two wall valves beside a stone step on a tiled utility balcony",
    width: 1200,
    height: 900,
  },
  inspectionCare: {
    src: "/images/joka-inspection-care.jpg",
    alt: "Bright living and dining room with balcony doors open to trees",
    width: 1408,
    height: 768,
  },
  monsoonBalcony: {
    src: "/images/joka-monsoon-balcony.jpg",
    alt: "Tiled balcony with a clear drain outlet and potted plants",
    width: 1408,
    height: 768,
  },
  vacantCare: {
    src: "/images/card-vacant-care.jpg",
    alt: "Sunlit empty living room with tall windows",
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
    alt: "Apartment building entrance with stone columns, timber ceiling and planting",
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
    alt: "Dining room with a dark stone wall and a timber table",
    width: 1408,
    height: 768,
  },
  proofVisitInspection: {
    src: "/images/proof-visit-inspection.jpg",
    alt: "Living room with sliding balcony doors open to palms",
    width: 1200,
    height: 900,
  },
  pmVacantAiring: {
    src: "/images/pm-vacant-airing.jpg",
    alt: "Empty apartment room with windows open to greenery",
    width: 1408,
    height: 768,
  },
  pmOccupiedVeranda: {
    src: "/images/pm-occupied-veranda.jpg",
    alt: "Family dining room with wooden shutters open to a shaded veranda",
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
    alt: "Driveway and stone entrance pergola of a gated residential society",
    width: 1408,
    height: 768,
  },
} as const satisfies Record<string, MediaAsset>;

export const BLOG_COVER_LIBRARY = [
  {
    label: "Rental Readiness Keys & Folder",
    src: "/images/blog-rental-readiness.jpg",
    alt: "Flat keys and a handover folder on a wooden table in morning light",
  },
  {
    label: "Joka Monsoon Balcony & Drain Care",
    src: "/images/joka-monsoon-balcony.jpg",
    alt: "Clean apartment balcony with floor tiles and a clear drain outlet",
  },
  {
    label: "Remote Ownership Portfolio Desk",
    src: "/images/blog-remote-ownership.jpg",
    alt: "Document folder and a cup of tea on a table beside wide apartment windows",
  },
  {
    label: "Gated Society Arrival Pergola",
    src: "/images/blog-society-entry.jpg",
    alt: "Driveway and entrance pergola of a gated residential society",
  },
  {
    label: "Vacant Flat Care Window Airing",
    src: "/images/pm-vacant-airing.jpg",
    alt: "Empty apartment room with windows open to greenery",
  },
  {
    label: "Occupied Family Dining Veranda",
    src: "/images/pm-occupied-veranda.jpg",
    alt: "Family dining room with wooden shutters open to a shaded veranda",
  },
  {
    label: "Plumbing & Utility Sill Inspection",
    src: "/images/joka-plumbing-detail.jpg",
    alt: "Two wall valves beside a stone step on a tiled utility balcony",
  },
  {
    label: "Residential Balcony Upkeep",
    src: "/images/card-maintenance.jpg",
    alt: "Well-maintained residential balcony with stone parapet, exterior wall sconce, and planters",
  },
] as const;
