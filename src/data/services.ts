export interface ServiceMatrixSection {
  included: {
    summary: string;
    items: string[];
  };
  costsExtra: {
    summary: string;
    items: string[];
  };
  howItWorks: {
    summary: string;
    steps: Array<{ title: string; detail: string }>;
  };
  ownerProvides: {
    summary: string;
    items: string[];
  };
}

export interface ServiceFaq {
  question: string;
  answer: string;
}

export interface ServiceDefinition {
  slug: "property-management" | "rental-management" | "maintenance";
  href: string;
  seoTitle: string;
  seoDescription: string;
  eyebrow: string;
  titlePlain: string;
  titleItalic: string;
  intro: string;
  matrix: ServiceMatrixSection;
  faqs: ServiceFaq[];
}

export const HOME_PILLARS = [
  {
    label: "Joka-based",
    title: "Local supervision",
    description:
      "On-site care across Godrej Se7en, DTC Southern Heights, PS The 102, and Joka.",
  },
  {
    label: "Photo-backed",
    title: "Documented visits",
    description:
      "Dated interior photos and CESC meter logs sent after every check.",
  },
  {
    label: "Pre-approved",
    title: "No surprise costs",
    description:
      "Written vendor quotes shared first; work begins only after your approval.",
  },
  {
    label: "1 contact",
    title: "Clear channels",
    description:
      "One named coordinator for owners, with a signed-in Resident Portal for tenants.",
  },
] as const;

export const HOME_FAQS: ServiceFaq[] = [
  {
    question: "I bought a flat in Godrej Se7en, DTC Southern Heights, or PS The 102 and left it closed. Can you manage it?",
    answer:
      "Yes. We run scheduled physical visits to air the rooms, run taps and flushes, check for monsoon seepage, record CESC meter readings, and coordinate with your housing society.",
  },
  {
    question: "Who pays for repairs and spare parts?",
    answer:
      "Your plan covers scheduled inspections and vendor supervision. Actual technician labour, parts, utility bills, and society dues are settled by the owner only after you approve our written quote.",
  },
  {
    question: "How do you verify tenants before handover?",
    answer:
      "We collect tenant KYC documents, prepare police verification and society intimation forms, and send shortlisted family or professional profiles for your final approval.",
  },
  {
    question: "How do current residents log repair requests?",
    answer:
      "Verified tenants receive access to the authenticated Resident Portal, where repair requests are logged by flat number and tracked with visit timings.",
  },
];

export const PROCESS_STEPS = [
  {
    number: "01",
    title: "Walk-through & photo baseline",
    description:
      "We inspect your flat or house, photograph every room, note CESC meters, and list pending snag work.",
  },
  {
    number: "02",
    title: "Written scope & key custody",
    description:
      "Confirm vacant care, rental readiness, or maintenance scope, plus your society gate authorisation.",
  },
  {
    number: "03",
    title: "Visits, tenants & repairs",
    description:
      "We run scheduled checks, accompany verified viewings, and supervise repairs without you visiting.",
  },
  {
    number: "04",
    title: "One monthly statement",
    description:
      "Receive dated visit photos, meter figures, rent tracking, and repair bills in one clear record.",
  },
] as const;

export const COVERAGE_ZONES = [
  {
    name: "Godrej Se7en, Joka",
    detail: "2 & 3 BHK investment flats and occupied homes looked after inside Godrej Se7en.",
  },
  {
    name: "DTC Southern Heights",
    detail: "Scheduled flat inspections, rental handovers, and society coordination near IIM Joka.",
  },
  {
    name: "PS The 102, Joka",
    detail: "Move-in readiness checks, verified tenant placement, and monsoon upkeep 2 minutes from Joka Metro.",
  },
  {
    name: "IIM Joka & Independent Homes",
    detail: "Residential houses and apartments across Diamond Park and Joka neighbourhoods.",
  },
] as const;

export const SERVICES_DATA: Record<ServiceDefinition["slug"], ServiceDefinition> = {
  "property-management": {
    slug: "property-management",
    href: "/property-management",
    seoTitle: "Residential Property Management Services in Joka",
    seoDescription:
      "Vacant and occupied residential property management in Joka, Kolkata. Scheduled inspections, utility tracking, society coordination, and documented reporting.",
    eyebrow: "Property Management",
    titlePlain: "Steady care for vacant and",
    titleItalic: "occupied homes",
    intro:
      "Designed for outstation, NRI, and local homeowners in Joka who want their apartment or independent house inspected, ventilated, and looked after without relying on ad-hoc favours.",
    matrix: {
      included: {
        summary: "Core oversight covered under your monthly management retainer.",
        items: [
          "Scheduled bi-weekly or monthly physical inspections with photo and checklist logs",
          "Ventilation check, running taps/flushes to prevent dry traps, and dampness/seepage screening",
          "Electricity, water, and housing society maintenance bill tracking and payment reminders",
          "Key custody protocol with logged access for authorised vendors or family visits",
          "Liaison with your residential welfare association (RWA) or building caretaker",
        ],
      },
      costsExtra: {
        summary: "Pass-through charges or optional tasks quoted clearly before any spend.",
        items: [
          "Actual utility bills, municipal property tax, and society maintenance charges",
          "Deep cleaning, pest control, appliance servicing, or plumbing/electrical repairs",
          "Emergency or unscheduled site visits outside the agreed inspection calendar",
          "Courier, notarisation, or physical document runs outside South Kolkata",
        ],
      },
      howItWorks: {
        summary: "A predictable rhythm from first key handover to routine reporting.",
        steps: [
          {
            title: "Initial baseline inspection",
            detail:
              "We record room-by-room photos, meter readings, key count, and existing fixtures.",
          },
          {
            title: "Care schedule & approval threshold",
            detail:
              "You choose monthly or bi-weekly visits and set a clear spending rule for minor consumables.",
          },
          {
            title: "Routine visit & ventilation",
            detail:
              "Our coordinator visits on schedule, airs out rooms, checks locks/windows, and verifies bills.",
          },
          {
            title: "Written photo report",
            detail:
              "You receive a concise summary after every visit highlighting status and any recommended upkeep.",
          },
        ],
      },
      ownerProvides: {
        summary: "What we need from you at onboarding to begin responsibly.",
        items: [
          "One working set of entrance, balcony, and letterbox keys",
          "Written authorisation letter for the housing society / RWA gate access",
          "Copies of current CESC electricity consumer ID and society maintenance account details",
          "Emergency contact preferences and clear approval rules for repairs",
        ],
      },
    },
    faqs: [
      {
        question: "Do you manage both vacant flats and occupied homes?",
        answer:
          "Yes. For vacant homes, visits focus on ventilation, dampness checks, plumbing flow, and security. For occupied homes—such as flats lived in by elderly parents or tenants—we act as the local coordinator for upkeep, bill follow-ups, and pre-approved repairs.",
      },
      {
        question: "Can you pay CESC or society bills on my behalf?",
        answer:
          "We track due dates and share payment links or invoices with you directly, or coordinate payments against an owner-funded float with receipts attached to every entry.",
      },
      {
        question: "How do I know someone actually visited the property?",
        answer:
          "Every scheduled visit produces timestamped interior and meter photographs along with a short condition note sent to your preferred email or WhatsApp channel.",
      },
    ],
  },
  "rental-management": {
    slug: "rental-management",
    href: "/rental-management",
    seoTitle: "Rental & Tenant Management in Joka, Kolkata",
    seoDescription:
      "End-to-end rental and tenancy management in Joka, Kolkata. Prospect coordination, verification support, move-in documentation, and ongoing tenancy administration.",
    eyebrow: "Rental Management",
    titlePlain: "Structured tenancy care from",
    titleItalic: "move-in to renewal",
    intro:
      "We coordinate the practical day-to-day work of renting a home in Joka—prospect viewings, paperwork preparation, documented handovers, and ongoing tenant communication—while keeping final tenant selection and legal terms in your hands.",
    matrix: {
      included: {
        summary: "Ongoing tenancy administration and onboarding coordination.",
        items: [
          "Rental readiness walkthrough and photography before listing the home",
          "Coordinating accompanied viewings for shortlisted residential prospects",
          "Collecting tenant KYC documents and coordinating police verification paperwork",
          "Room-by-room move-in and move-out condition inventory with photos",
          "Monthly rent follow-up reminders, deposit tracking, and renewal timeline alerts",
          "Dedicated Tenant Support channel so tenants do not bypass structured repair logging",
        ],
      },
      costsExtra: {
        summary: "Third-party statutory, brokerage, or pre-tenancy preparation costs.",
        items: [
          "Stamp duty, e-registration, or advocate drafting charges for leave-and-license/lease agreements",
          "Society move-in/move-out shifting fees or refundable association charges",
          "Pre-tenancy painting, deep cleaning, or fixture replacement before handover",
          "Tenant placement fee (agreed transparently upfront when Ibhan sources a new tenant)",
        ],
      },
      howItWorks: {
        summary: "Clear checkpoints before keys are ever handed to a tenant.",
        steps: [
          {
            title: "Make-ready check",
            detail:
              "We inspect appliances, locks, and paint condition so the home is documented before viewings.",
          },
          {
            title: "Prospect screening & owner sign-off",
            detail:
              "We share verified prospect profiles and employment details; you always make the final selection.",
          },
          {
            title: "Agreement & inventory handover",
            detail:
              "After agreement execution and verification filing, we record meter readings and inventory photos.",
          },
          {
            title: "Active tenancy administration",
            detail:
              "Rent reminders, periodic agreed inspections, and structured tenant repair coordination continue throughout the term.",
          },
        ],
      },
      ownerProvides: {
        summary: "Required from the homeowner before tenant onboarding.",
        items: [
          "Proof of ownership or authority to let (e.g., registered deed extract / tax receipt)",
          "Preferred rent range, security deposit terms, and house rules (family/bachelor/pet policy)",
          "Signed agreement approval and society no-objection / tenant intimation forms",
          "Bank account details for direct tenant rent transfers",
        ],
      },
    },
    faqs: [
      {
        question: "Does rent go directly to my bank account?",
        answer:
          "Yes. Unless you specifically arrange otherwise, tenants transfer rent and security deposits directly to your designated bank account. We track payment confirmations and follow up on delays.",
      },
      {
        question: "Who approves the tenant before the agreement is signed?",
        answer:
          "Always the property owner. We conduct site viewings and compile KYC documents, then present shortlisted applicants for your decision.",
      },
      {
        question: "How do tenants request repairs during the lease?",
        answer:
          "Tenants log issues through our dedicated Tenant Support page or WhatsApp desk. We verify whether the request is a routine tenant responsibility or an owner-approved repair before dispatching anyone.",
      },
    ],
  },
  maintenance: {
    slug: "maintenance",
    href: "/property-management#maintenance",
    seoTitle: "Property Maintenance & Repair Services in Joka",
    seoDescription:
      "Preventive property maintenance and supervised repair coordination in Joka, Kolkata. Plumber, electrician, seepage checks, and photo-verified completion.",
    eyebrow: "Maintenance & Repairs",
    titlePlain: "Supervised upkeep with",
    titleItalic: "pre-approved quotes",
    intro:
      "Managing a plumber, electrician, or waterproofing contractor from another city—or even across Kolkata—usually means chasing schedules and guessing outcomes. We inspect the fault, gather clear estimates, supervise the work, and verify completion.",
    matrix: {
      included: {
        summary: "Coordination, vendor supervision, and verification handled by Ibhan.",
        items: [
          "Initial on-site diagnostic visit to assess the reported or visible issue",
          "Sourcing itemised labour and material estimates from vetted local technicians",
          "On-site supervision during repair hours so keys are never left unattended",
          "Before-and-after photographic verification of completed work",
          "Seasonal pre-monsoon checks (balcony drains, window seals, terrace outlets)",
        ],
      },
      costsExtra: {
        summary: "Actual repair labour, spare parts, and specialist contractor invoices.",
        items: [
          "Technician labour charges, plumbing fittings, electrical spares, and hardware",
          "Major civil work, terrace waterproofing, exterior painting, or full AC overhauls",
          "Manufacturer-authorised appliance service fees (e.g., geyser, chimney, split AC PCB)",
          "Specialist emergency call-outs outside standard daytime hours",
        ],
      },
      howItWorks: {
        summary: "Nothing starts without your visibility into scope and price.",
        steps: [
          {
            title: "Issue noted and inspected",
            detail:
              "Triggered via scheduled inspection, owner request, or the Tenant Support page.",
          },
          {
            title: "Written estimate shared",
            detail:
              "We send photos of the fault along with a clear cost breakdown for your approval.",
          },
          {
            title: "Supervised execution",
            detail:
              "Our coordinator grants access, oversees workmanship, and checks parts replaced.",
          },
          {
            title: "Completion photos & invoice",
            detail:
              "You receive after-repair photographs and the vendor bill for your property record.",
          },
        ],
      },
      ownerProvides: {
        summary: "Needed from the owner to keep repairs prompt and transparent.",
        items: [
          "Written approval (WhatsApp or email) before any quoted repair is scheduled",
          "Timely vendor settlement or pre-agreed minor repair float",
          "Warranty cards or AMC details if specific appliances are still under manufacturer cover",
          "Society repair permission where building rules require advance notice (e.g., drilling or seepage work)",
        ],
      },
    },
    faqs: [
      {
        question: "Do you carry out major structural renovations?",
        answer:
          "Our core focus is residential maintenance, preventive upkeep, and everyday repairs (plumbing, electrical, carpentry, seepage, painting touch-ups). For full renovations, we can discuss scope separately or coordinate cleanly around existing plans.",
      },
      {
        question: "Will you start a repair without asking me first?",
        answer:
          "No, unless an active water leak or electrical hazard requires immediate shutoff to prevent damage—and even then we contact you immediately while isolating the fault.",
      },
      {
        question: "Can I use maintenance coordination without a full rental plan?",
        answer:
          "Yes. Owners of vacant or self-occupied family homes in Joka can engage Ibhan specifically for periodic preventive checks and supervised repairs.",
      },
    ],
  },
};

export const RESPONSIBILITIES_COMPARISON = [
  {
    area: "Routine site visits & photo logs",
    ibhan: "Conducts scheduled inspections and sends timestamped photos & notes.",
    owner: "Reviews updates and flags any specific items to check on the next visit.",
  },
  {
    area: "Repairs & vendor work",
    ibhan: "Diagnoses issue, gathers quotes, supervises technician on site, verifies completion.",
    owner: "Approves quoted costs in writing and settles vendor invoices.",
  },
  {
    area: "Tenancy & agreements",
    ibhan: "Coordinates viewings, KYC collection, inventory checks, and rent reminders.",
    owner: "Selects final tenant, approves agreement terms, receives rent directly.",
  },
  {
    area: "Utilities & society dues",
    ibhan: "Tracks meter readings, due dates, and RWA notices locally.",
    owner: "Funds actual utility, municipal tax, and society maintenance dues.",
  },
] as const;
