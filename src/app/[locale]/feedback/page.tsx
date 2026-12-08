import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/config/locales";
import { getFeedbackPage } from "@/content";
import { buildMetadata } from "@/i18n/metadata";
import { Container, Heading, JsonLd, PageHero, Section, Text } from "@/components/site";
import { FeedbackForm } from "@/components/site/forms/feedback-form";
import { breadcrumbList } from "@/server/structured-data";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/feedback">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const { meta } = await getFeedbackPage(locale);
  return buildMetadata({ locale, href: "/feedback", ...meta });
}

export default async function FeedbackPage({ params }: PageProps<"/[locale]/feedback">) {
  const locale = (await params).locale as Locale;
  const [page, tn] = await Promise.all([
    getFeedbackPage(locale),
    getTranslations({ locale, namespace: "Nav" }),
  ]);

  return (
    <main id="main">
      <JsonLd data={await breadcrumbList(locale, [{ label: tn("feedback"), href: "/feedback" }])} />
      <PageHero {...page.hero} />

      <Section>
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Heading>{page.form.title}</Heading>
            {page.form.intro && <Text>{page.form.intro}</Text>}
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <FeedbackForm />
          </div>
        </Container>
      </Section>
    </main>
  );
}
