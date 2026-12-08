import type { ServiceEntry } from "@/content/schemas";

/** A service's page, or the quote form with the service preselected when it has no page. */
export function serviceHref(service: Pick<ServiceEntry, "id" | "slug">) {
  return service.slug
    ? ({ pathname: "/services/[slug]", params: { slug: service.slug } } as const)
    : ({ pathname: "/contact", query: { service: service.id } } as const);
}
