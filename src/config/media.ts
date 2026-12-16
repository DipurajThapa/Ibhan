export interface MediaAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/**
 * Site photos (optimised WebP assets served with revalidating cache headers).
 */
export const MEDIA_ASSETS = {
  heroEditorialInterior: {
    src: "/images/hero-editorial-interior.webp",
    alt: "Sunlit living room with a curved sofa and glass doors open to a palm-lined terrace",
    width: 1344,
    height: 756,
  },
  communityTowers: {
    src: "/images/joka-community-towers.webp",
    alt: "Gated residential towers with a palm-lined walkway",
    width: 1200,
    height: 800,
  },
  dtcTowers: {
    src: "/images/dtc-southern-heights.webp",
    alt: "Modern residential towers beside a tree-lined driveway",
    width: 960,
    height: 720,
  },
  psThe102: {
    src: "/images/ps-the-102.webp",
    alt: "Residential clubhouse with a landscaped arrival courtyard",
    width: 960,
    height: 720,
  },
  independentHome: {
    src: "/images/joka-independent-home.webp",
    alt: "Two-storey family house with a shaded veranda and garden",
    width: 960,
    height: 720,
  },
  plumbingDetail: {
    src: "/images/joka-plumbing-detail.webp",
    alt: "Two wall valves beside a stone step on a tiled utility balcony",
    width: 960,
    height: 720,
  },
  inspectionCare: {
    src: "/images/joka-inspection-care.webp",
    alt: "Bright living and dining room with balcony doors open to trees",
    width: 1200,
    height: 800,
  },
  vacantCare: {
    src: "/images/card-vacant-care.webp",
    alt: "Sunlit empty living room with tall windows",
    width: 864,
    height: 1152,
  },
  occupiedCare: {
    src: "/images/card-occupied-care.webp",
    alt: "Warm, lived-in apartment living and dining room with natural window light",
    width: 864,
    height: 1152,
  },
  rentalManagement: {
    src: "/images/card-rental-management.webp",
    alt: "Apartment building entrance with stone columns, timber ceiling and planting",
    width: 864,
    height: 1152,
  },
  featureManagement: {
    src: "/images/feature-management.webp",
    alt: "Dining room with a dark stone wall and a timber table",
    width: 1200,
    height: 675,
  },
  proofVisitInspection: {
    src: "/images/proof-visit-inspection.webp",
    alt: "Living room with sliding balcony doors open to palms",
    width: 960,
    height: 720,
  },
  pmVacantAiring: {
    src: "/images/pm-vacant-airing.webp",
    alt: "Empty apartment room with windows open to greenery",
    width: 1200,
    height: 675,
  },
  pmOccupiedVeranda: {
    src: "/images/pm-occupied-veranda.webp",
    alt: "Family dining room with wooden shutters open to a shaded veranda",
    width: 1200,
    height: 675,
  },
} as const satisfies Record<string, MediaAsset>;

export const BLOG_COVER_LIBRARY = [
  {
    label: "Rental Readiness Keys & Folder",
    src: "/images/blog-rental-readiness.webp",
    alt: "Flat keys and a handover folder on a wooden table in morning light",
  },
  {
    label: "Joka Monsoon Balcony & Drain Care",
    src: "/images/joka-monsoon-balcony.webp",
    alt: "Clean apartment balcony with floor tiles and a clear drain outlet",
  },
  {
    label: "Remote Ownership Portfolio Desk",
    src: "/images/blog-remote-ownership.webp",
    alt: "Document folder and a cup of tea on a table beside wide apartment windows",
  },
  {
    label: "Gated Society Arrival Pergola",
    src: "/images/blog-society-entry.webp",
    alt: "Driveway and entrance pergola of a gated residential society",
  },
  {
    label: "Vacant Flat Care Window Airing",
    src: "/images/pm-vacant-airing.webp",
    alt: "Empty apartment room with windows open to greenery",
  },
  {
    label: "Occupied Family Dining Veranda",
    src: "/images/pm-occupied-veranda.webp",
    alt: "Family dining room with wooden shutters open to a shaded veranda",
  },
  {
    label: "Plumbing & Utility Sill Inspection",
    src: "/images/joka-plumbing-detail.webp",
    alt: "Two wall valves beside a stone step on a tiled utility balcony",
  },
  {
    label: "Residential Balcony Upkeep",
    src: "/images/card-maintenance.webp",
    alt: "Well-maintained residential balcony with stone parapet, exterior wall sconce, and planters",
  },
] as const;
