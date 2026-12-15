import type { SqliteDatabase } from "./client";

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  checklist?: string[];
  note?: string;
}

export interface GuideContent {
  intro: string;
  sections: GuideSection[];
  closingCta: string;
}

interface SeedGuideRecord {
  slug: string;
  title: string;
  excerpt: string;
  category: "rental-readiness" | "maintenance" | "nri-owners" | "society-rules";
  categoryLabel: string;
  readTimeMinutes: number;
  publishedDate: string;
  publishedAt: string;
  authorName: string;
  authorRole: string;
  coverImage: string;
  coverAlt: string;
  content: GuideContent;
  featured: number;
  published: number;
}

const SEED_GUIDES: SeedGuideRecord[] = [
  {
    slug: "5-checks-before-you-rent-out-your-flat-joka",
    title: "5 checks before you rent out your flat in Joka",
    excerpt:
      "Five practical checks to finish before listing or handing over keys: plumbing pressure, CESC meter records, society intimation, verification papers, and room photos.",
    category: "rental-readiness",
    categoryLabel: "Rental readiness",
    readTimeMinutes: 4,
    publishedDate: "12 March 2026",
    publishedAt: "2026-03-12T09:00:00.000Z",
    authorName: "Ibhan Operations Desk",
    authorRole: "Joka Property Stewardship",
    coverImage: "/images/blog-rental-readiness.jpg",
    coverAlt:
      "Residential apartment entrance lobby and courtyard in Joka ready for move-in inspection",
    featured: 1,
    published: 1,
    content: {
      intro:
        "Most tenancy disputes begin with details left unrecorded on move-in day. Finishing five straightforward checks in advance protects both the flat and your deposit.",
      sections: [
        {
          heading: "1. Run every tap, flush, and angle valve under pressure",
          paragraphs: [
            "Closed flats often hide dried washers or slow bathroom drain lines. Turning the water supply back on two weeks before viewings reveals small drips before a tenant unpacks.",
            "Fixing a ₹450 angle cock while the flat is empty avoids a Sunday urgency call later.",
          ],
          checklist: [
            "Check kitchen sink traps, bathroom health faucets, and geyser pressure valves.",
            "Test every MCB switch, ceiling fan regulator, and AC isolator.",
          ],
        },
        {
          heading: "2. Photograph the CESC meter and clear past dues",
          paragraphs: [
            "Record the CESC consumer number and opening unit reading in writing on handover day. Keep all previous electricity and society maintenance receipts in one folder.",
          ],
          note: "Write the opening meter figure into the handover sheet signed by both owner and tenant.",
        },
        {
          heading: "3. Confirm your housing society’s tenant rules early",
          paragraphs: [
            "Most gated complexes in Joka (Godrej Se7en, DTC Southern Heights, PS The 102) require an owner letter, tenant KYC copies, and advance booking for the service lift.",
            "Checking shifting charges and move-in timings early keeps handover calm on moving morning.",
          ],
        },
        {
          heading: "4. Prepare KYC and police verification paperwork",
          paragraphs: [
            "Collect government photo ID and employment or study proof for every adult resident before drafting the agreement. Submit local police intimation within the required window.",
          ],
        },
        {
          heading: "5. Take a dated room-by-room condition photo set",
          paragraphs: [
            "Walk every room once the flat is clean and empty. Photograph walls, wardrobes, kitchen counters, bathroom fittings, and keys counted out on a table.",
          ],
        },
      ],
      closingCta:
        "Want us to run this readiness walk-through for your flat in Joka before letting?",
    },
  },
  {
    slug: "monsoon-prep-checklist-kolkata-flats",
    title: "Monsoon prep checklist for vacant and occupied Kolkata flats",
    excerpt:
      "What we inspect between May and September in Joka: balcony drain outlets, window beading, AC sleeves, electrical trips, and fortnightly ventilation.",
    category: "maintenance",
    categoryLabel: "Maintenance",
    readTimeMinutes: 5,
    publishedDate: "28 March 2026",
    publishedAt: "2026-03-28T09:00:00.000Z",
    authorName: "Ibhan Maintenance Desk",
    authorRole: "Field Supervision, South Kolkata",
    coverImage: "/images/joka-monsoon-balcony.jpg",
    coverAlt:
      "Well-maintained residential balcony with stone parapet and drainage outlets in South Kolkata",
    featured: 1,
    published: 1,
    content: {
      intro:
        "Heavy South Kolkata rain finds every blocked balcony outlet and hairline window gap. One structured check before June prevents paint blistering and damp wardrobes later.",
      sections: [
        {
          heading: "1. Clear balcony and utility scupper drains",
          paragraphs: [
            "Dry leaves and dust cement into balcony corner outlets during April and May. Standing water against a sliding door sill seeps under skirting boards inside hours.",
          ],
          checklist: [
            "Flush every balcony and wash-area floor trap with a bucket of water.",
            "Check rainwater downpipes on top-floor and terrace-facing flats.",
          ],
        },
        {
          heading: "2. Inspect window rubber beading and AC pipe sleeves",
          paragraphs: [
            "Driving rain from the south-west enters around loose aluminium frame joints and unsealed split-AC core holes. Resealing with weather-grade silicone is quick when spotted dry.",
          ],
        },
        {
          heading: "3. Test earthing and RCCB trips before storm season",
          paragraphs: [
            "Moisture in external junction boxes trips poorly maintained residual current breakers. Ask an electrician to test the main RCCB button and check balcony light gaskets.",
          ],
        },
        {
          heading: "4. Keep vacant flats aired and traps filled",
          paragraphs: [
            "For closed apartments, humidity between June and September encourages mildew on curtains and wooden shutters. Scheduled daytime airing and flushing keeps air fresh and traps sealed.",
          ],
          note: "Never leave timber wardrobe doors shut tight over three humid months without dehumidifier sachets.",
        },
      ],
      closingCta:
        "Need a pre-monsoon inspection and written repair quote for your Joka flat?",
    },
  },
  {
    slug: "managing-joka-flat-from-another-city-or-abroad",
    title: "Managing a Joka flat from another city or abroad",
    excerpt:
      "How outstation and NRI homeowners keep full control of keys, repair approvals, direct rent transfers, and written monthly statements without flying in.",
    category: "nri-owners",
    categoryLabel: "NRI & distant owners",
    readTimeMinutes: 6,
    publishedDate: "4 April 2026",
    publishedAt: "2026-04-04T09:00:00.000Z",
    authorName: "Ibhan Owner Desk",
    authorRole: "Remote Stewardship, Joka",
    coverImage: "/images/blog-remote-ownership.jpg",
    coverAlt:
      "Bright, clean unfurnished apartment living room looked after between visits",
    featured: 1,
    published: 1,
    content: {
      intro:
        "Living in Bengaluru, Mumbai, London, or Dubai should not mean relying on neighbour favours when a tap leaks or a lease ends. Distance works calmly when authority and proof stay clearly separated.",
      sections: [
        {
          heading: "1. Separate rent banking from local supervision",
          paragraphs: [
            "Tenants should pay rent and security deposits straight into your designated Indian bank or NRO account by UPI or bank transfer.",
            "Your local property manager tracks due dates, sends polite reminders, and attaches repair receipts separately.",
          ],
        },
        {
          heading: "2. Set a clear written approval rule for repairs",
          paragraphs: [
            "Before handing over keys, agree on an exact spend rule. Nothing outside emergency shutoffs starts until you see photos of the fault and approve the written quote.",
          ],
          checklist: [
            "Written quote shared with part cost and technician labour listed separately.",
            "Supervisor stays present while the flat is open.",
            "After-work photographs attached to the monthly statement.",
          ],
        },
        {
          heading: "3. Issue a dated society authorisation letter",
          paragraphs: [
            "Housing societies rightly refuse entry to strangers. Provide a signed letter naming your Ibhan coordinator for inspections, meter reads, and vendor accompaniment.",
          ],
        },
        {
          heading: "4. Expect one structured update every month",
          paragraphs: [
            "Instead of scattered WhatsApp voice notes, ask for one clean monthly record showing visit dates, CESC reading, repairs completed, and upcoming agreement or bill deadlines.",
          ],
        },
      ],
      closingCta:
        "Living outside Kolkata? Share a brief about your flat and we will reply within 2 working hours.",
    },
  },
  {
    slug: "what-joka-housing-societies-ask-before-tenant-move-in",
    title: "What Joka housing societies ask before a tenant moves in",
    excerpt:
      "A clear checklist of documents and permissions housing societies in Joka (Godrej Se7en, DTC Southern Heights, PS The 102) typically request ahead of move-in day.",
    category: "society-rules",
    categoryLabel: "Society rules",
    readTimeMinutes: 4,
    publishedDate: "14 April 2026",
    publishedAt: "2026-04-14T09:00:00.000Z",
    authorName: "Ibhan Tenancy Desk",
    authorRole: "Society Liaison, Joka",
    coverImage: "/images/blog-society-entry.jpg",
    coverAlt:
      "Warm, tidy apartment living room in a residential society in Joka",
    featured: 0,
    published: 1,
    content: {
      intro:
        "Even with a signed rent agreement, a moving truck can be turned away at the society gate if one association form is missing. Preparing these five items four days before move-in avoids gate delays.",
      sections: [
        {
          heading: "1. Up-to-date society maintenance clearance",
          paragraphs: [
            "Almost every residential welfare association checks that quarterly or monthly maintenance dues are settled before issuing a tenant gate pass.",
          ],
        },
        {
          heading: "2. Owner intimation letter and KYC pack",
          paragraphs: [
            "Committees typically ask for a signed owner letter naming the incoming residents, alongside copies of their Aadhaar or passport, employment letter, and the executed agreement.",
          ],
          checklist: [
            "Owner’s signed authorisation or society intimation form.",
            "Copy of registered or notarised Leave and Licence / tenancy agreement.",
            "Police verification acknowledgement receipt where applicable.",
          ],
        },
        {
          heading: "3. Service lift slot and shifting deposit",
          paragraphs: [
            "Many complexes allow furniture movement only during daytime weekday or Saturday slots and collect a refundable shifting deposit (often ₹2,000 to ₹5,000) to cover common lobby wear.",
          ],
        },
        {
          heading: "4. Vehicle stickers and MyGate / gate app entry",
          paragraphs: [
            "Share vehicle registration numbers and household help details with the estate office two days ahead so residents settle in smoothly on day one.",
          ],
        },
      ],
      closingCta:
        "Handing over a flat in a Joka gated complex soon? Talk to us on WhatsApp.",
    },
  },
];

export function seedGuides(db: SqliteDatabase): void {
  const stmt = db.prepare(`
    INSERT INTO guides (
      slug, title, excerpt, category, category_label, read_time_minutes,
      published_date, published_at, author_name, author_role, cover_image,
      cover_alt, content_json, featured, published
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      excerpt = excluded.excerpt,
      category = excluded.category,
      category_label = excluded.category_label,
      read_time_minutes = excluded.read_time_minutes,
      published_date = excluded.published_date,
      published_at = excluded.published_at,
      author_name = excluded.author_name,
      author_role = excluded.author_role,
      cover_image = excluded.cover_image,
      cover_alt = excluded.cover_alt,
      content_json = excluded.content_json,
      featured = excluded.featured,
      published = excluded.published
  `);

  for (const guide of SEED_GUIDES) {
    stmt.run(
      guide.slug,
      guide.title,
      guide.excerpt,
      guide.category,
      guide.categoryLabel,
      guide.readTimeMinutes,
      guide.publishedDate,
      guide.publishedAt,
      guide.authorName,
      guide.authorRole,
      guide.coverImage,
      guide.coverAlt,
      JSON.stringify(guide.content),
      guide.featured,
      guide.published
    );
  }

  seedBlogPosts(db);
}

const BLOG_CATEGORY_MAP: Record<SeedGuideRecord["category"], string> = {
  "rental-readiness": "Rental & Society Compliance",
  maintenance: "Monsoon & Structural Care",
  "nri-owners": "Vacant Home Care",
  "society-rules": "Joka Community Guides",
};

const BLOG_COVER_MAP: Record<string, string> = {
  "5-checks-before-you-rent-out-your-flat-joka": "/images/blog-rental-readiness.jpg",
  "monsoon-prep-checklist-kolkata-flats": "/images/joka-monsoon-balcony.jpg",
  "managing-joka-flat-from-another-city-or-abroad": "/images/blog-remote-ownership.jpg",
  "what-joka-housing-societies-ask-before-tenant-move-in": "/images/blog-society-entry.jpg",
};

export function seedBlogPosts(db: SqliteDatabase): void {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO blog_posts (
      slug, title, summary, category, read_time, published_at,
      featured, status, cover_image, cover_alt, author_name,
      body_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?)
  `);

  for (const guide of SEED_GUIDES) {
    const sections = [
      {
        heading: "Key context for Joka homeowners",
        paragraphs: [guide.content.intro],
      },
      ...guide.content.sections.map((sec) => ({
        heading: sec.heading,
        paragraphs: [
          ...sec.paragraphs,
          ...(sec.checklist?.map((item) => `• ${item}`) || []),
          ...(sec.note ? [sec.note] : []),
        ],
      })),
    ];

    stmt.run(
      guide.slug,
      guide.title,
      guide.excerpt,
      BLOG_CATEGORY_MAP[guide.category],
      `${guide.readTimeMinutes} min read`,
      guide.publishedAt,
      guide.featured,
      BLOG_COVER_MAP[guide.slug] || guide.coverImage,
      guide.coverAlt,
      guide.authorName,
      JSON.stringify(sections),
      guide.publishedAt,
      guide.publishedAt
    );
  }
}
