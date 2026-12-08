"use server";

import "server-only";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { privacyNoticeVersion } from "@/config/legal";
import type { FormState } from "@/lib/form-state";
import { getCompany } from "@/server/company";
import { db } from "@/server/db/client";
import { feedback } from "@/server/db/schema";
import { sendEmail } from "@/server/email/send";
import { feedbackConfirmationEmail, feedbackNotificationEmail } from "@/server/email/templates";
import { errorState, formLocale, formValues, isBot } from "@/server/forms/helpers";
import { rateLimit } from "@/server/forms/rate-limit";
import { clientIp, hashIdentifier } from "@/server/forms/request";
import { feedbackSchema } from "@/server/forms/schemas";

/** Public feedback form. Order: honeypot, validation, rate limit, storage, then emails. */
export async function submitFeedback(_prev: FormState, formData: FormData): Promise<FormState> {
  const locale = formLocale(formData);
  // Bots get the same response as people, so they learn nothing.
  if (isBot(formData)) return { status: "success" };

  const values = formValues(formData);
  const parsed = feedbackSchema.safeParse(values);
  if (!parsed.success) return errorState(locale, values, parsed.error.issues);

  const limit = await rateLimit({
    key: `feedback:${hashIdentifier(await clientIp())}`,
    limit: 5,
    windowSeconds: 10 * 60,
  });
  if (!limit.ok) {
    const t = await getTranslations({ locale, namespace: "Forms.errors" });
    return errorState(locale, values, [], t("rateLimited"));
  }

  const input = parsed.data;
  let id: string;
  try {
    const [row] = await db()
      .insert(feedback)
      .values({
        locale,
        name: input.name,
        email: input.email,
        rating: input.rating ? Number(input.rating) : null,
        message: input.message,
        consentAt: new Date(),
        consentVersion: privacyNoticeVersion,
      })
      .returning({ id: feedback.id });
    id = row!.id;
  } catch (error) {
    console.error("[feedback] could not store feedback", error);
    const t = await getTranslations({ locale, namespace: "Forms.errors" });
    return errorState(locale, values, [], t("server"));
  }

  // Emails are sent after the response, so the visitor does not wait for the provider.
  after(async () => {
    const company = await getCompany();
    const entry = { ...input, id, locale };
    const related = { feedbackId: id };
    await sendEmail({
      ...(await feedbackNotificationEmail(entry, company)),
      template: "feedback-notification",
      related,
    });
    await sendEmail({
      ...(await feedbackConfirmationEmail(entry, company)),
      template: "feedback-confirmation",
      related,
    });
  });

  return { status: "success" };
}
