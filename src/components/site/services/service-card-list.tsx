import type { ServiceEntry } from "@/content/schemas";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { Heading, Text } from "../typography";
import { serviceHref } from "./service-href";

/**
 * Cards linking to service pages. The whole card is one link. A service without a page links to
 * the quote form instead, and its card says so with `quoteLabel`.
 */
export function ServiceCardList({
  services,
  quoteLabel,
  className,
}: {
  services: ServiceEntry[];
  quoteLabel?: string;
  className?: string;
}) {
  return (
    <ul className={cn("grid gap-6 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {services.map((service) => (
        <li key={service.id}>
          <Link
            href={serviceHref(service)}
            className="group flex h-full flex-col gap-4 border-t-2 border-brass-500 bg-white p-8 shadow-(--shadow-soft) transition-shadow hover:shadow-lg"
          >
            <Heading as="h3" className="text-2xl group-hover:text-navy-700">
              {service.title}
            </Heading>
            <Text className="flex-1">{service.summary}</Text>
            <span className="text-ink">
              {!service.slug && quoteLabel && (
                <span className="mr-2 text-sm font-medium">{quoteLabel}</span>
              )}
              <span
                aria-hidden
                className="inline-block transition-transform group-hover:translate-x-1"
              >
                →
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
