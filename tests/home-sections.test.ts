import { describe, expect, it } from "vitest";
import {
  homeSections,
  moveSection,
  parseHomeSections,
  sectionId,
  type HomeSection,
} from "@/store/home-sections";

const text = (change = {}) => ({
  kind: "text" as const,
  id: "a1",
  visible: true,
  title: "מי אנחנו",
  text: "חנות משפחתית",
  ...change,
});
const order = (sections: HomeSection[]) => sections.map(sectionId).join(" ");
const parse = (sections: unknown, theme: "quiet" | "catalog" = "quiet", hasBanner = false) =>
  parseHomeSections(JSON.stringify(sections), { theme, hasBanner });

describe("homeSections", () => {
  it("follows the Theme until the Merchant saves an order", () => {
    expect(order(homeSections(null, "quiet"))).toBe("hero deals products categories");
    expect(order(homeSections(null, "colorful"))).toBe("hero deals categories products");
  });

  it("keeps the saved order, and adds what was missing from it", () => {
    const saved: HomeSection[] = [text(), { kind: "products", visible: false }];
    const sections = homeSections(saved, "colorful");
    expect(order(sections)).toBe("a1 products hero deals categories");
    expect(sections.slice(0, 2)).toEqual(saved);
  });
});

describe("moveSection", () => {
  const sections = homeSections(null, "quiet");

  it("skips what has no place in the Theme's order", () => {
    expect(order(moveSection(sections, "products", -1, "quiet"))).toBe(
      "products hero deals categories",
    );
    expect(order(moveSection(sections, "hero", 1, "quiet"))).toBe("deals products hero categories");
    const withText = [...sections, text()];
    expect(order(moveSection(withText, "a1", -1, "catalog"))).toBe(
      "hero deals a1 products categories",
    );
  });

  it("changes nothing at either end", () => {
    expect(moveSection(sections, "hero", -1, "quiet")).toBe(sections);
    expect(moveSection(sections, "categories", 1, "quiet")).toBe(sections);
    expect(moveSection(sections, "products", 1, "catalog")).toBe(sections);
  });
});

describe("parseHomeSections", () => {
  it("trims the texts, and refuses an empty or a very long one", () => {
    expect(parse([text({ title: " שלום ", text: "" })]).sections).toEqual([
      text({ title: "שלום", text: "" }),
    ]);
    expect(parse([text({ title: " ", text: "\n" })]).errors?.sections.a1).toHaveProperty("title");
    expect(
      parse([text({ title: "א".repeat(101), text: "א".repeat(5001) })]).errors?.sections.a1,
    ).toEqual({ title: expect.stringContaining("100"), text: expect.stringContaining("5,000") });
  });

  it("refuses a homepage with nothing on it", () => {
    const onlyHero = [
      { kind: "hero", visible: true },
      { kind: "products", visible: false },
    ];
    expect(parse(onlyHero).errors).toBeUndefined();
    expect(parse(onlyHero, "catalog").errors).toHaveProperty("general");
    expect(parse(onlyHero, "catalog", true).errors).toBeUndefined();
    expect(parse([text({ visible: false })]).errors).toHaveProperty("general");
  });

  it("refuses too many texts, and anything that the form doesn't send", () => {
    const texts = Array.from({ length: 21 }, (_, i) => text({ id: `t${i}` }));
    expect(parse(texts.slice(1)).errors).toBeUndefined();
    expect(parse(texts).errors?.general).toContain("20");
    for (const wrong of [
      null,
      {},
      [null],
      [text(), text()],
      [{ kind: "video", visible: true }],
      [text({ id: "<b>" })],
      [{ kind: "hero" }],
    ]) {
      expect(parse(wrong).errors).toHaveProperty("general");
    }
    expect(parseHomeSections("[", { theme: "quiet", hasBanner: false }).errors).toHaveProperty("general");
  });
});
