import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/config/locales";
import { getFaqPage } from "@/content";
import { companyTokens, fillTokens } from "@/content/tokens";
import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/i18n/metadata";
import { getCompany } from "@/server/company";
import { breadcrumbList, faqPage } from "@/server/structured-data";
import { Container, CtaBand, FaqList, Heading, JsonLd, PageHero, Section } from "@/components/site";

export async function generateMetadata({ params }: PageProps<"/[locale]/faq">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const { meta } = await getFaqPage(locale);
  return buildMetadata({ locale, href: "/faq", ...meta });
}

export default async function FaqPage({ params }: PageProps<"/[locale]/faq">) {
  const locale = (await params).locale as Locale;
  const [page, company, tn, t] = await Promise.all([
    getFaqPage(locale),
    getCompany(),
    getTranslations({ locale, namespace: "Nav" }),
    getTranslations({ locale, namespace: "Faq" }),
  ]);
  const tokens = companyTokens(company, siteConfig.url);
  const groups = page.groups.map((group) => ({
    title: group.title,
    items: group.items.map((item) => ({
      question: fillTokens(item.question, tokens),
      answer: fillTokens(item.answer, tokens),
    })),
  }));

  return (
    <main id="main">
      <JsonLd
        data={[
          await breadcrumbList(locale, [{ label: tn("faq"), href: "/faq" }]),
          faqPage(groups.flatMap((group) => group.items)),
        ]}
      />
      <PageHero {...page.hero} />

      <Section>
        <Container className="grid gap-12 lg:grid-cols-12">
          <nav aria-labelledby="faq-topics" className="lg:col-span-4">
            <div className="space-y-4 lg:sticky lg:top-28">
              <Heading as="h2" size="h3" id="faq-topics">
                {t("topics")}
              </Heading>
              <ul className="space-y-2">
                {groups.map((group, index) => (
                  <li key={group.title}>
                    <a
                      href={`#faq-${index + 1}`}
                      className="text-body underline-offset-4 hover:text-ink hover:underline"
                    >
                      {group.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
          <div className="space-y-14 lg:col-span-8">
            {groups.map((group, index) => (
              <section
                key={group.title}
                id={`faq-${index + 1}`}
                aria-labelledby={`faq-${index + 1}-title`}
                className="scroll-mt-28 space-y-4"
              >
                <Heading as="h2" size="h3" id={`faq-${index + 1}-title`}>
                  {group.title}
                </Heading>
                <FaqList headingLevel="h3" items={group.items} />
              </section>
            ))}
          </div>
        </Container>
      </Section>

      <CtaBand {...page.cta} />
    </main>
  );
}
