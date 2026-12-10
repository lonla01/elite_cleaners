"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { initialFormState } from "@/lib/form-state";
import { submitContact } from "@/server/actions/contact";
import {
  CheckboxField,
  ChoiceGroup,
  Honeypot,
  SelectField,
  TextAreaField,
  TextField,
} from "./fields";
import { ErrorSummary, SubmitButton, SuccessPanel } from "./form-parts";

type Option = { value: string; label: string };

const propertyTypes = ["apartment", "house", "office", "retail", "medical", "other"] as const;
const countries = ["LU", "FR", "BE", "DE", "other"] as const;

/**
 * Quote request form. Every field is required except the company. `?service=<id>` and
 * `?area=<commune id>` (from service and area pages) preselect the service and commune.
 */
export function ContactForm({
  serviceGroups,
  areas,
  phone,
}: {
  serviceGroups: { label: string; options: Option[] }[];
  areas: Record<string, string>;
  phone: string;
}) {
  const t = useTranslations("Forms");
  const tc = useTranslations("Contact");
  const locale = useLocale();
  const [state, action] = useActionState(submitContact, initialFormState);
  const formRef = useRef<HTMLFormElement>(null);
  const submittedType = state.status === "error" ? state.values.propertyType : undefined;
  const [propertyType, setPropertyType] = useState("");
  // After a failed attempt the form remounts with the submitted values: follow them.
  const [lastAttempt, setLastAttempt] = useState<number | undefined>();
  const attempt = state.status === "error" ? state.attempt : undefined;
  if (attempt !== lastAttempt) {
    setLastAttempt(attempt);
    setPropertyType(typeof submittedType === "string" ? submittedType : "");
  }

  useEffect(() => {
    // Read the query after hydration so the page itself stays static. Fields are set directly
    // (no re-render), so nothing the visitor has already typed is lost.
    const form = formRef.current;
    if (!form) return;
    const query = new URLSearchParams(window.location.search);
    const service = form.elements.namedItem("service");
    const location = form.elements.namedItem("location");
    const serviceId = query.get("service");
    const area = query.get("area");
    if (service instanceof HTMLSelectElement && !service.value && serviceId) {
      if ([...service.options].some((o) => o.value === serviceId)) service.value = serviceId;
    }
    if (location instanceof HTMLInputElement && !location.value && area && areas[area]) {
      location.value = areas[area];
    }
  }, [areas]);

  if (state.status === "success") {
    return (
      <SuccessPanel title={tc("successTitle")}>
        <p>{tc("successBody")}</p>
        <p>{tc("successUrgent", { phone })}</p>
      </SuccessPanel>
    );
  }

  const failed = state.status === "error" ? state : undefined;
  const errors = failed?.fieldErrors ?? {};
  const value = (name: string) => {
    const v = failed?.values[name];
    return typeof v === "string" ? v : undefined;
  };
  // "Other" opens a text field to describe the property.
  const propertyTypeOther = propertyType === "other";
  const optional = t("optional");
  const fieldLabels = Object.fromEntries(
    [
      "name",
      "email",
      "phone",
      "company",
      "service",
      "propertyType",
      "propertyTypeOther",
      "country",
      "postalCode",
      "location",
      "preferredContact",
      "message",
      "consent",
    ].map((f) => [f, t(`fields.${f}`)]),
  );

  return (
    <form
      key={failed?.attempt}
      ref={formRef}
      action={action}
      noValidate
      className="relative space-y-6"
    >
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
        <TextField
          name="phone"
          type="tel"
          label={t("fields.phone")}
          autoComplete="tel"
          required
          hint={t("hints.phone")}
          defaultValue={value("phone")}
          error={errors.phone}
        />
        <TextField
          name="company"
          label={t("fields.company")}
          optionalLabel={optional}
          autoComplete="organization"
          defaultValue={value("company")}
          error={errors.company}
        />
        <SelectField
          name="service"
          label={t("fields.service")}
          required
          defaultValue={value("service") ?? ""}
          error={errors.service}
        >
          <option value="">{t("options.selectPlaceholder")}</option>
          <option value="unsure">{t("options.serviceNotSure")}</option>
          {serviceGroups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          ))}
        </SelectField>
        <SelectField
          name="propertyType"
          label={t("fields.propertyType")}
          required
          defaultValue={value("propertyType") ?? ""}
          onChange={(e) => setPropertyType(e.target.value)}
          error={errors.propertyType}
        >
          <option value="">{t("options.selectPlaceholder")}</option>
          {propertyTypes.map((type) => (
            <option key={type} value={type}>
              {t(`options.propertyType.${type}`)}
            </option>
          ))}
        </SelectField>
        {propertyTypeOther && (
          <TextField
            name="propertyTypeOther"
            label={t("fields.propertyTypeOther")}
            required
            defaultValue={value("propertyTypeOther")}
            error={errors.propertyTypeOther}
            className="sm:col-span-2"
          />
        )}
        <SelectField
          name="country"
          label={t("fields.country")}
          autoComplete="country"
          required
          defaultValue={value("country") ?? "LU"}
          error={errors.country}
        >
          <option value="">{t("options.selectPlaceholder")}</option>
          {countries.map((country) => (
            <option key={country} value={country}>
              {t(`options.country.${country}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          name="postalCode"
          label={t("fields.postalCode")}
          hint={t("hints.postalCode")}
          autoComplete="postal-code"
          required
          defaultValue={value("postalCode")}
          error={errors.postalCode}
        />
        <TextField
          name="location"
          label={t("fields.location")}
          hint={t("hints.location")}
          autoComplete="address-level2"
          required
          defaultValue={value("location")}
          error={errors.location}
          className="sm:col-span-2"
        />
      </div>

      <ChoiceGroup
        type="radio"
        name="preferredContact"
        label={t("fields.preferredContact")}
        required
        defaultValue={value("preferredContact") ?? "email"}
        error={errors.preferredContact}
        options={(["email", "phone", "whatsapp"] as const).map((v) => ({
          value: v,
          label: t(`options.preferredContact.${v}`),
        }))}
      />

      <TextAreaField
        name="message"
        label={t("fields.message")}
        hint={t("hints.message")}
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
        {t.rich("consent", {
          link: (chunks) => (
            <Link href="/privacy" target="_blank" className="underline underline-offset-2">
              {chunks}
            </Link>
          ),
        })}
      </CheckboxField>

      <SubmitButton label={tc("submit")} pendingLabel={t("submitting")} />
    </form>
  );
}
