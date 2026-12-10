import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import type { z } from "zod";
import { allLocales } from "@/config/locales";
// Vite cannot resolve the nested dynamic JSON imports used by the file source, so tests read
// the same files from disk (with the same English fallback and validation).
vi.mock("./source/fs", () => ({
  async readContent(path: string, locale: string, schema: z.ZodType) {
    const read = (l: string) =>
      readFile(`content/${l}/${path}.json`, "utf8").then(JSON.parse, () => undefined);
    return schema.parse((await read(locale)) ?? (await read("en")));
  },
}));

import { privacyNoticeVersion } from "@/config/legal";
import serviceIds from "../../content/services.json";
import {
  getAreasPage,
  getFaqPage,
  getLegalPage,
  getServicesPage,
  listCommunes,
  listServiceCategories,
  listServiceEntries,
  listServices,
} from "./index";

describe("content", () => {
  it("FAQ page has the same questions in every locale", async () => {
    const counts = await Promise.all(
      allLocales.map(async (locale) =>
        (await getFaqPage(locale)).groups.map((group) => group.items.length),
      ),
    );
    for (const count of counts) expect(count).toEqual(counts[0]);
  });

  it.each(allLocales)("services are valid and consistent (%s)", async (locale) => {
    const [services, categories] = await Promise.all([
      listServices(locale),
      listServiceCategories(locale),
      getServicesPage(locale),
    ]);
    const ids = new Set(services.map((s) => s.id));
    expect(new Set(services.map((s) => s.slug)).size).toBe(services.length);
    for (const service of services) {
      expect(categories.map((c) => c.id)).toContain(service.category);
      for (const related of service.related) {
        expect(ids, `${service.id} → ${related}`).toContain(related);
        expect(related).not.toBe(service.id);
      }
    }
  });

  it.each(allLocales)(
    "every service in the list is valid, with or without a page (%s)",
    async (locale) => {
      const [entries, pages, categories] = await Promise.all([
        listServiceEntries(locale),
        listServices(locale),
        listServiceCategories(locale),
      ]);
      expect(entries).toHaveLength(serviceIds.length);
      expect(new Set(entries.map((s) => s.id)).size).toBe(entries.length);
      for (const entry of entries) expect(categories.map((c) => c.id)).toContain(entry.category);
      // Exactly the services with a page have a slug.
      expect(
        entries
          .filter((s) => s.slug)
          .map((s) => s.id)
          .sort(),
      ).toEqual(pages.map((s) => s.id).sort());
    },
  );

  it.each(allLocales)("communes reference valid services and communes (%s)", async (locale) => {
    const [communes, services] = await Promise.all([
      listCommunes(locale),
      listServices(locale),
      getAreasPage(locale),
    ]);
    const communeIds = communes.map((c) => c.id);
    const serviceIds = services.map((s) => s.id);
    expect(new Set(communes.map((c) => c.slug)).size).toBe(communes.length);
    for (const commune of communes) {
      for (const id of commune.services) expect(serviceIds).toContain(id);
      for (const id of commune.nearby) expect(communeIds).toContain(id);
      if (commune.kind === "quarter") expect(communeIds).toContain(commune.parent);
    }
  });

  it("the privacy notice version matches the privacy policy date", async () => {
    expect((await getLegalPage("privacy", "en")).updated).toBe(privacyNoticeVersion);
  });

  it.each(allLocales)("legal pages are valid (%s)", async (locale) => {
    for (const id of ["privacy", "cookies", "legal-notice"] as const) {
      await expect(getLegalPage(id, locale)).resolves.toBeDefined();
    }
  });
});
