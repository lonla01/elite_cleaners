import type { ServiceCategory, ServiceEntry } from "@/content/schemas";

/** Serializable navigation model passed from server to client components. */
export type NavCategory = Pick<ServiceCategory, "id" | "title" | "navTitle"> & {
  services: Pick<ServiceEntry, "id" | "slug" | "title">[];
};

export const primaryLinks = [
  { key: "about", href: "/about" },
  { key: "howItWorks", href: "/how-it-works" },
  { key: "faq", href: "/faq" },
  { key: "quote", href: "/areas" },
  { key: "contact", href: "/contact" },
] as const;
