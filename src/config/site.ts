export interface NavItem {
  label: string;
  href: string;
}

export const SITE_CONFIG = {
  brandName: "Ibhan Property Management",
  shortName: "Ibhan",
  tagline: "Relieved. Every detail is already handled.",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://ibhan.in",
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919611987667").replace(/\D/g, ""),
  contactPhone: process.env.NEXT_PUBLIC_CONTACT_PHONE || "+91 96119 87667",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "dipuraj.thapa@gmail.com",
  officeAddress:
    process.env.NEXT_PUBLIC_OFFICE_ADDRESS ||
    "Godrej Se7en, Joka, Kolkata, West Bengal, India - 700104",
  // Turn on only once an analytics tool is installed; it brings back the cookie choice.
  analyticsEnabled: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true",
  officeHours: "Monday – Saturday, 9:30 am – 6:30 pm IST",
  serviceCorridors: [
    "Godrej Se7en, Joka",
    "DTC Southern Heights, Joka",
    "PS The 102, Joka",
    "IIM Joka & Diamond Park",
    "Joka Residential Areas",
  ],
} as const;

export const PRIMARY_NAV: NavItem[] = [
  { label: "Property Management", href: "/property-management" },
  { label: "Rental Management", href: "/rental-management" },
  { label: "Repairs", href: "/property-management#maintenance" },
  { label: "Blog", href: "/blog" },
  { label: "About Ibhan", href: "/about" },
];

export const FOOTER_NAV = {
  services: [
    { label: "Property Management", href: "/property-management" },
    {
      label: "Maintenance & Repairs",
      href: "/property-management#maintenance",
    },
    { label: "Rental Management", href: "/rental-management" },
    { label: "Blog and Owner Guides", href: "/blog" },
  ],
  company: [
    { label: "Home", href: "/" },
    { label: "About Ibhan", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "Resident Portal", href: "/tenant-support" },
    { label: "Staff sign in", href: "/admin" },
  ],
};

export function buildWhatsAppUrl(message: string): string {
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encoded}`;
}
