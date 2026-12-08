import type { Metadata } from "next";
import type { Locale } from "@/config/locales";
import { getHowItWorksPage } from "@/content";
import { companyTokens, fillTokens } from "@/content/tokens";
import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/i18n/metadata";
import { getCompany } from "@/server/company";
import {
  Container,
  CtaBand,
  FaqList,
  FeatureGrid,
  Heading,
  PageHero,
  Section,
  SectionHeader,
  StepsList,
} from "@/components/site";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/how-it-works">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const { meta } = await getHowItWorksPage(locale);
  return buildMetadata({ locale, href: "/how-it-works", ...meta });
}

export default async function HowItWorksPage({ params }: PageProps<"/[locale]/how-it-works">) {
  const locale = (await params).locale as Locale;
  const [page, company] = await Promise.all([getHowItWorksPage(locale), getCompany()]);
  const tokens = companyTokens(company, siteConfig.url);
  const fill = (text: string) => fillTokens(text, tokens);

  return (
    <main id="main">
      <PageHero {...page.hero} />

      <Section>
        <Container className="space-y-14">
          <SectionHeader
            eyebrow={page.steps.eyebrow}
            title={page.steps.title}
            intro={page.steps.intro}
          />
          <StepsList steps={page.steps.items} locale={locale} detailed />
        </Container>
      </Section>

      <Section tone="navy">
        <Container className="space-y-14">
          <SectionHeader eyebrow={page.promises.eyebrow} title={page.promises.title} />
          <FeatureGrid items={page.promises.items} />
        </Container>
      </Section>

      <Section>
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHeader eyebrow={page.faq.eyebrow} title={page.faq.title} />
          </div>
          <div className="space-y-14 lg:col-span-8">
            {page.faq.groups.map((group) => (
              <div key={group.title} className="space-y-4">
                <Heading as="h3" size="h3">
                  {group.title}
                </Heading>
                <FaqList
                  headingLevel="h4"
                  items={group.items.map((item) => ({
                    question: fill(item.question),
                    answer: fill(item.answer),
                  }))}
                />
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <CtaBand {...page.cta} />
    </main>
  );
}
