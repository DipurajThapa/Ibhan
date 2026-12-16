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
      "We work in Godrej Se7en, DTC Southern Heights, PS The 102 and the rest of Joka.",
  },
  {
    label: "Photo-backed",
    title: "Documented visits",
    description:
      "Dated room and electricity meter photos after every visit.",
  },
  {
    label: "Pre-approved",
    title: "No surprise costs",
    description:
      "A written quote comes first. Work starts only after you approve it.",
  },
  {
    label: "1 contact",
    title: "Clear channels",
    description:
      "One named person for owners, and a sign-in portal where tenants report repairs.",
  },
] as const;

export const HOME_FAQS: ServiceFaq[] = [
  {
    question: "I bought a flat in Godrej Se7en, DTC Southern Heights, or PS The 102 and left it closed. Can you manage it?",
    answer:
      "Yes. We run scheduled physical visits to air the rooms, run taps and flushes, check for monsoon seepage, record the electricity meter, and coordinate with your housing society.",
  },
  {
    question: "Who pays for repairs and spare parts?",
    answer:
      "Your plan covers scheduled inspections and vendor supervision. Actual technician labour, parts, utility bills, and society dues are settled by the owner only after you approve our written quote.",
  },
  {
    question: "How do you verify tenants before handover?",
    answer:
      "We collect photo ID and proof of work or study, and prepare the police and society forms. You see each interested tenant's details and make the final choice.",
  },
  {
    question: "How do current residents log repair requests?",
    answer:
      "We give each tenant a login for the Resident Portal. They report the problem there, add a photo and see when someone is coming.",
  },
];

export const PROCESS_STEPS = [
  {
    number: "01",
    title: "We walk through the flat",
    description:
      "We photograph every room, note the electricity meter reading and list anything that needs fixing.",
  },
  {
    number: "02",
    title: "You agree the scope",
    description:
      "We write down what is included and the fee. You hand over keys and a letter for the society gate.",
  },
  {
    number: "03",
    title: "We visit and supervise",
    description:
      "We make the visits, show the flat to tenants and stay with technicians, so you do not have to travel.",
  },
  {
    number: "04",
    title: "You get a monthly report",
    description:
      "Visit photos, the meter reading, rent received and repair bills, all in one place.",
  },
] as const;

export const COVERAGE_ZONES = [
  {
    name: "Godrej Se7en, Joka",
    detail: "2 and 3 BHK flats, vacant or lived in, looked after inside Godrej Se7en.",
  },
  {
    name: "DTC Southern Heights",
    detail: "Regular visits, rental handovers and society paperwork near IIM Joka.",
  },
  {
    name: "PS The 102, Joka",
    detail: "Getting flats ready, finding tenants and monsoon checks close to Joka Metro.",
  },
  {
    name: "IIM Joka & Independent Homes",
    detail: "Houses and flats in Diamond Park and nearby parts of Joka.",
  },
] as const;

export const SERVICES_DATA: Record<ServiceDefinition["slug"], ServiceDefinition> = {
  "property-management": {
    slug: "property-management",
    href: "/property-management",
    seoTitle: "Vacant Flat Care and Home Repairs in Joka | Ibhan",
    seoDescription:
      "Scheduled visits, bill tracking, society coordination and supervised repairs for vacant flats and family homes in Joka, Kolkata.",
    eyebrow: "Property Management",
    titlePlain: "Steady care for vacant and",
    titleItalic: "occupied homes",
    intro:
      "Designed for outstation, NRI, and local homeowners in Joka who want their apartment or independent house inspected, ventilated, and looked after without relying on ad-hoc favours.",
    matrix: {
      included: {
        summary: "Covered by your monthly management fee.",
        items: [
          "Visits every two weeks or every month, with photos and a checklist",
          "Rooms aired, taps and flushes run, and walls checked for damp",
          "Reminders for electricity, water and society maintenance bills",
          "Keys held safely, with a record of who used them and when",
          "Contact with your society office or building caretaker",
        ],
      },
      costsExtra: {
        summary: "Quoted before any money is spent.",
        items: [
          "Actual utility bills, municipal property tax, and society maintenance charges",
          "Deep cleaning, pest control, appliance servicing, or plumbing/electrical repairs",
          "Emergency or unscheduled site visits outside the agreed inspection calendar",
          "Courier, notarisation, or physical document runs outside South Kolkata",
        ],
      },
      howItWorks: {
        summary: "From handing over the keys to regular reports.",
        steps: [
          {
            title: "First inspection",
            detail:
              "We record room-by-room photos, meter readings, key count, and existing fixtures.",
          },
          {
            title: "Visit schedule and spending limit",
            detail:
              "You choose monthly or two-weekly visits and set a limit for small purchases.",
          },
          {
            title: "Regular visits",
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
        summary: "What we need from you to start.",
        items: [
          "One working set of entrance, balcony, and letterbox keys",
          "Written authorisation letter for the housing society / RWA gate access",
          "A recent electricity bill and society maintenance account details",
          "Emergency contact preferences and clear approval rules for repairs",
        ],
      },
    },
    faqs: [
      {
        question: "Do you manage both vacant flats and occupied homes?",
        answer:
          "Yes. For vacant homes, visits focus on ventilation, dampness checks, plumbing flow, and security. For occupied homes, such as a flat where your parents live, we are the local contact for upkeep, bills and repairs you have approved.",
      },
      {
        question: "Can you pay electricity or society bills on my behalf?",
        answer:
          "We track due dates and send you the payment link or invoice. If you prefer, you can keep money with us for bills, and every payment comes with a receipt.",
      },
      {
        question: "How much does property management cost?",
        answer:
          "The fee depends on the home, the services you need and how often we visit. We confirm it in writing before you sign anything. The list of what costs extra is on this page.",
      },
      {
        question: "How do I know someone actually visited the property?",
        answer:
          "After every visit we send dated photos of the rooms and the meter, with a short note on the flat's condition, by email or WhatsApp.",
      },
    ],
  },
  "rental-management": {
    slug: "rental-management",
    href: "/rental-management",
    seoTitle: "Rental Management in Joka, Kolkata | Ibhan",
    seoDescription:
      "Rent out your Joka flat without being there. We arrange viewings, tenant papers, handover photos and rent follow-up. You choose the tenant.",
    eyebrow: "Rental Management",
    titlePlain: "Rental management for",
    titleItalic: "flats in Joka",
    intro:
      "We show the flat, collect tenant papers, record the handover and deal with day-to-day questions until the agreement ends. You pick the tenant and set the terms.",
    matrix: {
      included: {
        summary: "Finding a tenant, handover and day-to-day follow-up.",
        items: [
          "Rental readiness walkthrough and photography before listing the home",
          "Coordinating accompanied viewings for shortlisted residential prospects",
          "Collecting tenant KYC documents and coordinating police verification paperwork",
          "Room-by-room move-in and move-out condition inventory with photos",
          "Monthly rent follow-up reminders, deposit tracking, and renewal timeline alerts",
          "A Resident Portal where the tenant reports repairs and follows progress",
        ],
      },
      costsExtra: {
        summary: "Paid to third parties, or agreed with you first.",
        items: [
          "Stamp duty, registration and lawyer's fees for the rental agreement",
          "Society move-in/move-out shifting fees or refundable association charges",
          "Pre-tenancy painting, deep cleaning, or fixture replacement before handover",
          "Tenant placement fee when Ibhan finds a new tenant, agreed with you first",
        ],
      },
      howItWorks: {
        summary: "What happens before a tenant gets the keys.",
        steps: [
          {
            title: "Getting the flat ready",
            detail:
              "We inspect appliances, locks, and paint condition so the home is documented before viewings.",
          },
          {
            title: "Viewings and your decision",
            detail:
              "We share verified prospect profiles and employment details; you always make the final selection.",
          },
          {
            title: "Agreement & inventory handover",
            detail:
              "Once the agreement is signed and the police form is filed, we record meter readings and inventory photos.",
          },
          {
            title: "While the tenant lives there",
            detail:
              "We keep sending rent reminders, visit at the agreed intervals and arrange repairs for the tenant until the agreement ends.",
          },
        ],
      },
      ownerProvides: {
        summary: "What we need before a tenant moves in.",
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
        question: "I live abroad. Does the tenant have to deduct tax from my rent?",
        answer:
          "Generally yes. When the owner is a non-resident for tax, the tenant deducts tax before paying rent, usually at 30% plus surcharge and cess, unless you hold a certificate for a lower rate. Please confirm your case with a chartered accountant.",
      },
      {
        question: "Do tenant details have to go to the police?",
        answer:
          "In Kolkata Police areas, yes: the police have ordered owners to submit tenant details to the local station, and these orders are renewed from time to time. Parts of Joka come under a different police district, so we first confirm which station covers your society, then help you file its form.",
      },
      {
        question: "Who approves the tenant before the agreement is signed?",
        answer:
          "Always the property owner. We conduct site viewings and compile KYC documents, then present shortlisted applicants for your decision.",
      },
      {
        question: "How do tenants request repairs during the lease?",
        answer:
          "Tenants report problems in the Resident Portal or on WhatsApp. We check whether it is the tenant's job or yours, and ask you before any paid work starts.",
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
        summary: "Finding, supervising and checking the work.",
        items: [
          "A first visit to look at the problem",
          "Sourcing itemised labour and material estimates from local technicians",
          "On-site supervision during repair hours so keys are never left unattended",
          "Before-and-after photographic verification of completed work",
          "Seasonal pre-monsoon checks (balcony drains, window seals, terrace outlets)",
        ],
      },
      costsExtra: {
        summary: "The repair itself, parts and specialist contractors.",
        items: [
          "Technician labour charges, plumbing fittings, electrical spares, and hardware",
          "Major civil work, terrace waterproofing, exterior painting, or full AC overhauls",
          "Manufacturer-authorised appliance service fees (e.g., geyser, chimney, split AC PCB)",
          "Specialist emergency call-outs outside standard daytime hours",
        ],
      },
      howItWorks: {
        summary: "No paid work starts until you have seen the price.",
        steps: [
          {
            title: "Issue noted and inspected",
            detail:
              "Found on a visit, or reported by you or your tenant.",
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
        summary: "What keeps a repair moving.",
        items: [
          "Written approval (WhatsApp or email) before any quoted repair is scheduled",
          "Payment for approved repairs on time, or a small sum set aside in advance for minor ones",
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
          "No. The one exception is shutting off water or power to stop a leak or an electrical danger, and we contact you straight away.",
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
