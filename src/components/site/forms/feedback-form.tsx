"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { initialFormState } from "@/lib/form-state";
import { submitFeedback } from "@/server/actions/feedback";
import { CheckboxField, ChoiceGroup, Honeypot, TextAreaField, TextField } from "./fields";
import { ErrorSummary, SubmitButton, SuccessPanel } from "./form-parts";

const ratings = ["5", "4", "3", "2", "1"] as const;

/** Customer feedback form: name, email, an optional overall rating and a message. */
export function FeedbackForm() {
  const t = useTranslations("Forms");
  const tf = useTranslations("Feedback");
  const locale = useLocale();
  const [state, action] = useActionState(submitFeedback, initialFormState);

  if (state.status === "success") {
    return (
      <SuccessPanel title={tf("successTitle")}>
        <p>{tf("successBody")}</p>
      </SuccessPanel>
    );
  }

  const failed = state.status === "error" ? state : undefined;
  const errors = failed?.fieldErrors ?? {};
  const value = (name: string) => {
    const v = failed?.values[name];
    return typeof v === "string" ? v : undefined;
  };
  const fieldLabels = {
    name: t("fields.name"),
    email: t("fields.email"),
    rating: t("fields.rating"),
    message: t("fields.feedback"),
    consent: t("fields.consent"),
  };

  return (
    <form key={failed?.attempt} action={action} noValidate className="relative space-y-6">
      {failed && (
        <ErrorSummary
          title={t("errors.summary")}
          message={failed.message}
          errors={errors}
          labels={fieldLabels}
        />
      )}
      <input type="hidden" name="locale" value={locale} />
      <Honeypot />

      <div className="grid gap-6 sm:grid-cols-2">
        <TextField
          name="name"
          label={t("fields.name")}
          autoComplete="name"
          required
          defaultValue={value("name")}
          error={errors.name}
        />
        <TextField
          name="email"
          type="email"
          label={t("fields.email")}
          autoComplete="email"
          required
          defaultValue={value("email")}
          error={errors.email}
        />
      </div>

      <ChoiceGroup
        type="radio"
        name="rating"
        label={t("fields.rating")}
        optionalLabel={t("optional")}
        defaultValue={value("rating")}
        error={errors.rating}
        options={ratings.map((v) => ({ value: v, label: t(`options.rating.${v}`) }))}
      />

      <TextAreaField
        name="message"
        label={t("fields.feedback")}
        hint={t("hints.feedback")}
        required
        defaultValue={value("message")}
        error={errors.message}
      />

      <CheckboxField
        name="consent"
        required
        defaultChecked={value("consent") === "on"}
        error={errors.consent}
      >
        {t.rich("consentFeedback", {
          link: (chunks) => (
            <Link href="/privacy" target="_blank" className="underline underline-offset-2">
              {chunks}
            </Link>
          ),
        })}
      </CheckboxField>

      <SubmitButton label={tf("submit")} pendingLabel={t("submitting")} />
    </form>
  );
}
