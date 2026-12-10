import "server-only";
import { z } from "zod";
import serviceIds from "../../../content/services.json";

/** Error messages are keys under `Forms.errors` in messages/<locale>.json. */

const requiredText = (max: number) =>
  z
    .string({ error: "required" })
    .trim()
    .min(1, { error: "required" })
    .max(max, { error: "tooLong" });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: "tooLong" })
    .optional()
    .transform((v) => v || undefined);

const email = z
  .string({ error: "required" })
  .trim()
  .min(1, { error: "required" })
  .max(254, { error: "tooLong" })
  .pipe(z.email({ error: "email" }))
  .transform((v) => v.toLowerCase());

const phonePattern = /^\+?[0-9][0-9 ()./-]{5,24}$/;
const phone = requiredText(30).regex(phonePattern, { error: "phone" });

const consent = z.literal("on", { error: "consent" });

export const propertyTypes = [
  "apartment",
  "house",
  "office",
  "retail",
  "medical",
  "other",
] as const;

export const countries = ["LU", "FR", "BE", "DE", "other"] as const;

/** Postcode formats of Luxembourg and its neighbours; anything plausible elsewhere. */
const postalCodePatterns: Record<(typeof countries)[number], RegExp> = {
  LU: /^(L-?)?\d{4}$/i,
  FR: /^\d{5}$/,
  BE: /^\d{4}$/,
  DE: /^\d{5}$/,
  other: /^[A-Z0-9][A-Z0-9 -]{1,9}$/i,
};

/** A select with a "Please choose" placeholder: the empty value counts as missing. */
const requiredChoice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.enum(values, { error: (issue) => (issue.input ? "invalid" : "required") });

/** Service ids, plus "unsure" ("Not sure yet: please advise me"), stored as no service. */
const serviceChoices = ["unsure", ...serviceIds] as [string, ...string[]];

/** Every field is required except the company. */
export const contactSchema = z
  .object({
    name: requiredText(120),
    email,
    phone,
    company: optionalText(120),
    service: requiredChoice(serviceChoices).transform((v) => (v === "unsure" ? undefined : v)),
    propertyType: requiredChoice(propertyTypes),
    /** Required when the property type is "other". */
    propertyTypeOther: optionalText(120),
    country: requiredChoice(countries),
    postalCode: requiredText(12),
    location: requiredText(120),
    preferredContact: z.enum(["email", "phone", "whatsapp"], { error: "required" }),
    message: requiredText(5000).min(10, { error: "messageTooShort" }),
    consent,
  })
  .refine((data) => postalCodePatterns[data.country].test(data.postalCode.trim()), {
    path: ["postalCode"],
    error: "postalCode",
    // Check the postcode even when other fields are invalid, as long as both values parsed.
    when: ({ value }) => {
      const v = value as { country?: unknown; postalCode?: unknown };
      return (
        typeof v.postalCode === "string" &&
        v.postalCode.trim() !== "" &&
        countries.includes(v.country as (typeof countries)[number])
      );
    },
  })
  .refine((data) => data.propertyType !== "other" || !!data.propertyTypeOther, {
    path: ["propertyTypeOther"],
    error: "required",
    when: ({ value }) => (value as { propertyType?: unknown }).propertyType === "other",
  })
  .transform((data) => ({
    ...data,
    propertyTypeOther: data.propertyType === "other" ? data.propertyTypeOther : undefined,
    // Luxembourg postcodes are stored as L-1234.
    postalCode:
      data.country === "LU"
        ? `L-${data.postalCode.replace(/^L-?/i, "")}`
        : data.postalCode.toUpperCase(),
  }));
export type ContactInput = z.infer<typeof contactSchema>;

export const languages = ["lb", "fr", "de", "en", "pt", "other"] as const;
export const availabilities = [
  "full-time",
  "part-time",
  "mornings",
  "evenings",
  "weekends",
  "flexible",
] as const;

export const careersSchema = z.object({
  name: requiredText(120),
  email,
  phone,
  languages: z.array(z.enum(languages, { error: "invalid" })).min(1, { error: "languages" }),
  availability: z.enum(availabilities, { error: "required" }),
  message: optionalText(3000),
  consent,
});
export type CareersInput = z.infer<typeof careersSchema>;

/** Ratings from best to worst, as shown in the form. */
export const ratings = ["5", "4", "3", "2", "1"] as const;

export const feedbackSchema = z.object({
  name: requiredText(120),
  email,
  rating: z
    .enum(ratings, { error: "invalid" })
    .optional()
    .or(z.literal("").transform(() => undefined)),
  message: requiredText(5000).min(10, { error: "messageTooShort" }),
  consent,
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

/** CV uploads: up to 5 MB, PDF or Word, checked by content rather than by name. */
export const CV_MAX_BYTES = 5 * 1024 * 1024;

export function detectCvType(bytes: Uint8Array): { contentType: string; ext: string } | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return { contentType: "application/pdf", ext: "pdf" };
  // DOCX and ODT are zip containers.
  if (starts(0x50, 0x4b, 0x03, 0x04)) {
    return {
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ext: "docx",
    };
  }
  if (starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) {
    return { contentType: "application/msword", ext: "doc" };
  }
  return null;
}
