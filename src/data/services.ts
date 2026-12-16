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
  matrix: ServiceMatrixSection;
  faqs: ServiceFaq[];
}

export const HOME_FAQS: ServiceFaq[] = [
  {
    question: "I bought a flat in Godrej Se7en, DTC Southern Heights, or PS The 102 and left it closed. Can you manage it?",
    answer:
      "Yes. Ibhan Property Management visits your closed flat on agreed days to air the rooms, run taps and flushes, check walls and balcony drains for damp, photograph the electricity meter, and coordinate with your housing society office.",
  },
  {
    question: "Which areas in Joka and South-West Kolkata do you cover?",
    answer:
      "Our on-ground field team handles property visits, key custody, and supervised repairs across Joka (700104), including Godrej Se7en, DTC Southern Heights, PS The 102, Diamond Park, and nearby residences. For rental placement, we work with tenants commuting along Diamond Harbour Road and the Joka to Majerhat Purple Line Metro through Thakurpukur, Sakherbazar, Behala, and Taratala.",
  },
  {
    question: "Who pays for repairs and spare parts?",
    answer:
      "You pay only after approving our itemised written quote. Your monthly management fee covers scheduled visits and on-site supervision while technicians work. Technician labour, spare parts, electricity bills, and society charges are separate.",
  },
  {
    question: "How do you verify tenants before handover?",
    answer:
      "We collect government photo ID and proof of work or study for every adult occupant, prepare society move-in forms, and assist with local police tenant verification. You review the shortlisted applicant details and make the final choice.",
  },
  {
    question: "How do current residents log repair requests?",
    answer:
      "Each active resident receives access to the Ibhan Resident Portal. They can submit a repair request with photos, track coordinator assignment, and see scheduled visit updates in one place.",
  },
];

export const PROCESS_STEPS = [
  {
    title: "We walk through the flat",
    description:
      "We photograph every room, note the electricity meter reading and list anything that needs fixing.",
  },
  {
    title: "You agree the scope",
    description:
      "We write down what is included and the fee. You hand over keys and a letter for the society gate.",
  },
  {
    title: "We visit and supervise",
    description:
      "We make the visits, show the flat to tenants and stay with technicians, so you do not have to travel.",
  },
  {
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
    name: "DTC Southern Heights, Joka",
    detail: "Regular visits, rental handovers and society paperwork near IIM Joka.",
  },
  {
    name: "PS The 102, Joka",
    detail: "Getting flats ready, finding tenants and monsoon checks close to Joka Metro.",
  },
  {
    name: "Independent houses",
    detail: "Houses and flats in Diamond Park and nearby parts of Joka.",
  },
] as const;

export const SERVICES_DATA: Record<
  "property-management" | "rental-management" | "maintenance",
  ServiceDefinition
> = {
  "property-management": {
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
          "Electricity, water and society bills, and property tax",
          "Deep cleaning, pest control, appliance servicing and repairs",
          "Emergency visits, or visits outside the agreed days",
          "Courier, notary and document trips outside South Kolkata",
        ],
      },
      howItWorks: {
        summary: "From handing over the keys to regular reports.",
        steps: [
          {
            title: "First inspection",
            detail:
              "We photograph every room and note the meter reading, the keys and what is in the flat.",
          },
          {
            title: "Visit schedule and approvals",
            detail:
              "You choose monthly or two-weekly visits and tell us how you want to approve costs.",
          },
          {
            title: "Regular visits",
            detail:
              "We come on the agreed day, air the rooms, check locks and windows, and look at the bills.",
          },
          {
            title: "Written photo report",
            detail:
              "After every visit you get dated photos and a short note on anything that needs attention.",
          },
        ],
      },
      ownerProvides: {
        summary: "What we need from you to start.",
        items: [
          "One set of keys for the entrance, balcony and letterbox",
          "A letter that lets us in at the society gate",
          "A recent electricity bill and your society account details",
          "Who to call in an emergency, and who approves repairs",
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
    matrix: {
      included: {
        summary: "Viewings, handover and day-to-day follow-up.",
        items: [
          "A walk through the flat and photos before it is listed",
          "Viewings, with one of us present each time",
          "Tenant ID papers and the police verification form",
          "A photo record of each room at move-in and move-out",
          "Monthly rent reminders, a deposit record and notice before renewal",
          "A Resident Portal where the tenant reports repairs and follows progress",
        ],
      },
      costsExtra: {
        summary: "Paid to third parties, or agreed with you first.",
        items: [
          "Stamp duty, registration and lawyer's fees for the rental agreement",
          "Society charges for moving in or out",
          "Painting, deep cleaning or new fittings before handover",
          "Tenant placement fee when Ibhan finds a new tenant, agreed with you first",
        ],
      },
      howItWorks: {
        summary: "What happens before a tenant gets the keys.",
        steps: [
          {
            title: "Getting the flat ready",
            detail:
              "We check appliances, locks and paint, and tell you which small repairs are worth doing.",
          },
          {
            title: "Viewings and your decision",
            detail:
              "We send you each interested tenant's ID and work details. You make the final choice.",
          },
          {
            title: "Agreement and handover",
            detail:
              "Once the agreement is signed and the police form is filed, we note the meter reading and photograph every room.",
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
          "Proof that you own the flat or may let it, such as the deed or a tax receipt",
          "The rent and deposit you want, and any house rules",
          "Your signature on the agreement and the society's tenant forms",
          "The bank account the rent should go to",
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
          "Always you. We show the flat, collect ID and work papers, and send you the details so that you can decide.",
      },
      {
        question: "How do tenants request repairs during the lease?",
        answer:
          "Tenants report problems in the Resident Portal or on WhatsApp. We inspect the fault, confirm whether it falls under owner or tenant responsibility under the agreement, and ask for your approval on a written quote before any paid work starts.",
      },
      {
        question: "Do you use an 11-month Leave and License or a registered residential lease?",
        answer:
          "Most residential flat rentals in Joka start with a structured 11-month Leave and License agreement covering rent, refundable deposit, notice period, society rules, and maintenance responsibilities. If you and your tenant prefer a longer multi-year registered lease in West Bengal, we coordinate document preparation and advise having an advocate review registration stamp duty requirements.",
      },
    ],
  },
  maintenance: {
    matrix: {
      included: {
        summary: "Finding, supervising and checking the work.",
        items: [
          "A first visit to look at the problem",
          "Itemised quotes for labour and parts from local technicians",
          "One of us in the flat while the work is done",
          "Photos before and after the repair",
          "A check of balcony drains, window seals and terrace outlets before the monsoon",
        ],
      },
      costsExtra: {
        summary: "The repair itself, parts and specialist contractors.",
        items: [
          "The technician's labour, fittings and spare parts",
          "Larger jobs such as waterproofing, outside painting or a full AC overhaul",
          "Service fees charged by the maker of a geyser, chimney or AC",
          "Emergency call-outs outside daytime hours",
        ],
      },
      howItWorks: {
        summary: "No paid work starts until you have seen the price.",
        steps: [
          {
            title: "We look at the fault",
            detail:
              "Found on a visit, or reported by you or your tenant.",
          },
          {
            title: "You get a written quote",
            detail:
              "We send photos of the fault and what each part of the repair costs.",
          },
          {
            title: "We stay while it is fixed",
            detail:
              "We let the technician in, watch the work and check the parts that were replaced.",
          },
          {
            title: "You see the result",
            detail:
              "We send photos of the finished repair and the technician's bill.",
          },
        ],
      },
      ownerProvides: {
        summary: "What keeps a repair moving.",
        items: [
          "Your approval of the quote, by WhatsApp or email",
          "Payment for approved repairs on time, or a small sum set aside in advance for minor ones",
          "Warranty cards for appliances still under cover",
          "Society permission where the rules ask for it, for example before drilling",
        ],
      },
    },
    faqs: [
      {
        question: "Do you carry out major structural renovations?",
        answer:
          "Our main work is everyday repairs: plumbing, electrical, carpentry, damp and painting touch-ups. For a full renovation, talk to us first and we will tell you whether we can help.",
      },
      {
        question: "Will you start a repair without asking me first?",
        answer:
          "No. The one exception is shutting off water or power to stop a leak or an electrical danger, and we contact you straight away.",
      },
    ],
  },
};

export const RESPONSIBILITIES_COMPARISON = [
  {
    area: "Routine site visits & photo logs",
    ibhan: "Visits on the agreed days and sends dated photos and notes.",
    owner: "Reviews updates and flags any specific items to check on the next visit.",
  },
  {
    area: "Repairs & vendor work",
    ibhan: "Diagnoses issue, gathers quotes, supervises technician on site, verifies completion.",
    owner: "Approves quoted costs in writing and settles vendor invoices.",
  },
  {
    area: "Tenancy & agreements",
    ibhan: "Arranges viewings, tenant papers, the photo record and rent reminders.",
    owner: "Selects final tenant, approves agreement terms, receives rent directly.",
  },
  {
    area: "Utilities & society dues",
    ibhan: "Tracks meter readings, due dates and society notices.",
    owner: "Pays the electricity, tax and society bills.",
  },
] as const;
