import { describe, expect, it } from "vitest";
import { contactSchema } from "./schemas";

const valid = {
  name: "Anne Muller",
  email: "Anne@Example.lu",
  phone: "+352 621 123 456",
  company: "",
  service: "window-cleaning",
  propertyType: "apartment",
  country: "LU",
  postalCode: "1234",
  location: "Strassen",
  preferredContact: "email",
  message: "Windows of a three-bedroom flat, twice a year.",
  consent: "on",
};

const errorsOf = (input: Record<string, unknown>) => {
  const result = contactSchema.safeParse(input);
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));
};

describe("contactSchema", () => {
  it("accepts a complete request and normalises it", () => {
    const data = contactSchema.parse(valid);
    expect(data.postalCode).toBe("L-1234");
    expect(data.email).toBe("anne@example.lu");
    expect(data.company).toBeUndefined();
  });

  it("requires every field except the company", () => {
    const empty = Object.fromEntries(Object.keys(valid).map((k) => [k, ""]));
    const errors = errorsOf(empty);
    for (const field of Object.keys(valid).filter((k) => k !== "company")) {
      expect(errors, field).toHaveProperty(field);
    }
    expect(errors).not.toHaveProperty("company");
    expect(errors.service).toBe("required");
    expect(errors.country).toBe("required");
  });

  it('requires a description when the property type is "other"', () => {
    expect(errorsOf({ ...valid, propertyType: "other" }).propertyTypeOther).toBe("required");
    expect(
      contactSchema.parse({ ...valid, propertyType: "other", propertyTypeOther: "Boat" })
        .propertyTypeOther,
    ).toBe("Boat");
    // A description left over from an earlier choice is dropped.
    expect(
      contactSchema.parse({ ...valid, propertyTypeOther: "Boat" }).propertyTypeOther,
    ).toBeUndefined();
  });

  it('stores "not sure" as no service', () => {
    expect(contactSchema.parse({ ...valid, service: "unsure" }).service).toBeUndefined();
  });

  it.each([
    ["LU", "L-1234", "L-1234"],
    ["LU", "l1234", "L-1234"],
    ["FR", "57100", "57100"],
    ["BE", "6700", "6700"],
    ["DE", "54290", "54290"],
    ["other", "sw1a 1aa", "SW1A 1AA"],
  ])("accepts %s postcode %s", (country, postalCode, stored) => {
    expect(contactSchema.parse({ ...valid, country, postalCode }).postalCode).toBe(stored);
  });

  it.each([
    ["LU", "12345"],
    ["FR", "5710"],
    ["BE", "L-6700"],
    ["DE", "ABCDE"],
  ])("rejects %s postcode %s, even when other fields are invalid", (country, postalCode) => {
    expect(errorsOf({ ...valid, name: "", country, postalCode }).postalCode).toBe("postalCode");
  });
});
