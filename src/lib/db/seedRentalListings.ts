import type { SqliteDatabase } from "./client";

const STARTER_RENTAL_LISTINGS = [
  {
    slug: "sunlit-2bhk-godrej-se7en-joka",
    title: "Sunlit 2 BHK overlooking landscaped courtyard",
    society: "Godrej Se7en",
    locality: "Godrej Se7en, Joka",
    configuration: "2 BHK",
    areaSqft: 985,
    furnishing: "semi-furnished",
    monthlyRent: 22000,
    securityDeposit: 44000,
    maintenanceCharges: "₹3,200 / month (society bill)",
    availableFrom: "Immediate",
    eligibility: "Families or working professionals with valid ID and work proof.",
    description:
      "A bright, well-ventilated 2 BHK flat on a mid-level floor inside Godrej Se7en. Morning light fills the living room and main balcony, which looks out over the inner palms rather than the main road.\n\nThe flat comes with modular kitchen cabinets, chimney, geysers in both bathrooms, ceiling fans, and wardrobe storage in both bedrooms. Our Joka coordinator holds the keys locally, completes the move-in photo record with you, and handles society move-in paperwork.",
    amenities: [
      "Modular kitchen with chimney",
      "Geysers in both bathrooms",
      "Covered basement parking",
      "24x7 gated security and intercom",
      "Full power backup",
      "Clubhouse, gym, and walking track",
    ],
    nearby: [
      "Joka Metro Station (6 mins)",
      "IIM Calcutta (8 mins)",
      "ESI Hospital Joka",
      "Diamond Park Market",
    ],
    photos: [
      {
        src: "/images/joka-inspection-care.webp",
        alt: "Bright living and dining room with balcony doors open to greenery",
      },
      {
        src: "/images/pm-vacant-airing.webp",
        alt: "Well-ventilated bedroom with wide windows",
      },
      {
        src: "/images/joka-community-towers.webp",
        alt: "Godrej Se7en residential towers and landscaped walkway",
      },
    ],
  },
  {
    slug: "spacious-3bhk-dtc-southern-heights-joka",
    title: "Spacious 3 BHK family flat near IIM Joka",
    society: "DTC Southern Heights",
    locality: "DTC Southern Heights, Joka",
    configuration: "3 BHK",
    areaSqft: 1280,
    furnishing: "semi-furnished",
    monthlyRent: 27500,
    securityDeposit: 55000,
    maintenanceCharges: "₹3,800 / month (society bill)",
    availableFrom: "1st of next month",
    eligibility: "Families preferred. Direct agreement with the flat owner.",
    description:
      "A corner 3 BHK apartment with cross-ventilation, two balconies, and a separate utility area for the washing machine. Ideal for a family working in South Kolkata or near IIM Joka.\n\nAll plumbing valves, window seals, and balcony drains have been checked ahead of handover. Rent is paid directly into the owner's bank account, and residents receive Resident Portal access for tracked repair requests.",
    amenities: [
      "Cross-ventilated corner layout",
      "Two balconies plus utility space",
      "Wardrobes and kitchen storage",
      "Two lifts per tower",
      "24x7 security and CCTV",
      "Swimming pool and children's play area",
    ],
    nearby: [
      "IIM Calcutta (5 mins)",
      "Joka Metro Station (7 mins)",
      "Vivekananda Mission School",
      "Diamond Harbour Road bus stop",
    ],
    photos: [
      {
        src: "/images/pm-occupied-veranda.webp",
        alt: "Warm dining and living area opening to a shaded veranda",
      },
      {
        src: "/images/dtc-southern-heights.webp",
        alt: "Residential towers beside a tree-lined driveway",
      },
      {
        src: "/images/joka-monsoon-balcony.webp",
        alt: "Clean tiled apartment balcony with clear rain drain",
      },
    ],
  },
  {
    slug: "bright-3bhk-ps-the-102-joka",
    title: "Move-in ready 3 BHK close to Joka Metro",
    society: "PS The 102",
    locality: "PS The 102, Joka",
    configuration: "3 BHK",
    areaSqft: 1190,
    furnishing: "fully-furnished",
    monthlyRent: 31000,
    securityDeposit: 62000,
    maintenanceCharges: "₹4,100 / month (society bill)",
    availableFrom: "Immediate",
    eligibility: "Families or corporate professionals. Minimum 11-month agreement.",
    description:
      "A freshly serviced, fully furnished 3 BHK flat inside PS The 102, minutes from Joka Metro. Equipped with split ACs, sofa seating, dining table, beds with mattresses, refrigerator, and washing machine so you can move in without waiting on deliveries.\n\nIbhan coordinates the society NOC, police verification form, meter reading photo, and move-in inventory before handing over the keys.",
    amenities: [
      "Split ACs in living room and bedrooms",
      "Complete living, dining, and bedroom furniture",
      "Refrigerator, washing machine, and modular kitchen",
      "Dedicated covered car parking",
      "Clubhouse, indoor games, and landscaped gardens",
      "24x7 security and power backup",
    ],
    nearby: [
      "Joka Metro Station (4 mins)",
      "IIM Calcutta (9 mins)",
      "Bharat Sevashram Hospital",
      "Behala Chowrasta (15 mins)",
    ],
    photos: [
      {
        src: "/images/proof-visit-inspection.webp",
        alt: "Sunlit living room with sliding balcony doors opening to palms",
      },
      {
        src: "/images/ps-the-102.webp",
        alt: "Clubhouse and landscaped arrival courtyard",
      },
      {
        src: "/images/card-occupied-care.webp",
        alt: "Furnished living and dining room in natural light",
      },
    ],
  },
] as const;

export function seedRentalListings(db: SqliteDatabase): void {
  // Starter listings are strictly opt-in for demo environments so fresh databases
  // never auto-publish unverified sample flats as live inventory.
  if (process.env.IBHAN_DEMO_SEED !== "true") return;

  const row = db.prepare("SELECT COUNT(*) AS total FROM rental_listings").get();
  if (Number(row?.total || 0) > 0) return;

  const nowIso = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO rental_listings (
       slug, title, society, locality, configuration, area_sqft, furnishing,
       monthly_rent, security_deposit, maintenance_charges, available_from,
       eligibility, description, amenities_json, nearby_json, photos_json,
       status, verified, owner_auth_confirmed, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 1, 1, ?, ?)`
  );

  for (const item of STARTER_RENTAL_LISTINGS) {
    stmt.run(
      item.slug,
      item.title,
      item.society,
      item.locality,
      item.configuration,
      item.areaSqft,
      item.furnishing,
      item.monthlyRent,
      item.securityDeposit,
      item.maintenanceCharges,
      item.availableFrom,
      item.eligibility,
      item.description,
      JSON.stringify(item.amenities),
      JSON.stringify(item.nearby),
      JSON.stringify(item.photos),
      nowIso,
      nowIso
    );
  }
}
