/**
 * Default company identity. These are PLACEHOLDERS (see PLACEHOLDERS.md).
 *
 * Single place to edit: from milestone 6 onwards, these values seed the `settings` table,
 * and staff edit them in /admin/settings. The public site, emails and documents then read
 * the DB values through `getCompanySettings()`. This file remains the fallback used before
 * the database is seeded (for example at build time or in tests).
 */
export const companyDefaults = {
  name: "KLELITECLEANERS Luxembourg",
  /** Initials shown as the header and footer logo until a real logo is supplied. */
  monogram: "KL",
  legalName: "KLELITECLEANERS Luxembourg S.à r.l.",
  tagline: "[TAGLINE]",
  address: {
    street: "Rue des Mérovingiens 8",
    postcode: "L-8070",
    city: "Bertrange",
    country: "LU",
  },
  phone: "+352 661 513 161",
  whatsapp: "+352 661 513 161",
  email: "contact@klelitecleaners.com",
  /** Receives notifications for new leads and job applications. */
  notificationEmail: "contact@klelitecleaners.com",
  rcsNumber: "B000000",
  businessPermitNumber: "[00000000/0]",
  vatNumber: "LU00000000",
  iban: "LU00 0000 0000 0000 0000",
  bic: "[BICXXXXX]",
  foundedYear: 2000,
  social: {
    linkedin: "",
    instagram: "",
  },
  openingHours: "Mo-Su 07:00-22:00",
} as const;

export type CompanyDetails = typeof companyDefaults;
