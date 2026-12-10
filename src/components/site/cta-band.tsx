import type { ContentLinkData } from "@/content/schemas";
import { Container } from "./container";
import { ContentButtonLink } from "./content-link";
import { Heading, Lead } from "./typography";
import { Section } from "./section";

type Props = {
  title: string;
  body: string;
  primary: ContentLinkData;
  secondary?: ContentLinkData;
  extra?: { title: string; body: string; link: ContentLinkData };
};

export function CtaBand({ title, body, primary, secondary, extra }: Props) {
  return (
    <Section tone="navy">
      <Container className="space-y-14">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-(--container-prose) space-y-5">
            <Heading>{title}</Heading>
            <Lead>{body}</Lead>
          </div>
          <div className="flex flex-wrap gap-4">
            {/* The quote button turns green on hover, like the floating quote button. */}
            <ContentButtonLink
              link={primary}
              variant="light"
              size="lg"
              className="hover:bg-success hover:text-white"
            />
            {secondary && <ContentButtonLink link={secondary} variant="outline" size="lg" />}
          </div>
        </div>
        {extra && (
          <div className="flex flex-col gap-10 border-t border-ivory/20 pt-14 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-(--container-prose) space-y-5">
              <Heading size="h3">{extra.title}</Heading>
              <Lead>{extra.body}</Lead>
            </div>
            <div className="flex flex-wrap gap-4">
              <ContentButtonLink link={extra.link} variant="outline" size="lg" />
            </div>
          </div>
        )}
      </Container>
    </Section>
  );
}
