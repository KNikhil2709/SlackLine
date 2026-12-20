import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { en, type Key } from "./en";
import { LANGUAGES } from "./languages";

const keys = Object.keys(en) as Key[];
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
const PARTIAL: string[] = [];
const files = readdirSync(new URL("./locales", import.meta.url)).filter((f) => f.endsWith(".ts"));

describe("translations", () => {
  it("has a file for every language except English", () => {
    expect(files.map((f) => f.replace(".ts", "")).sort()).toEqual(LANGUAGES.map((l) => l.code).filter((c) => c !== "en").sort());
  });
  for (const file of files) {
    it(`${file}: every phrase, same placeholders, no unknown keys`, async () => {
      const strings = (await import(`./locales/${file}`)).default as Record<string, string>;
      if (!PARTIAL.includes(file)) expect(keys.filter((k) => !strings[k]?.trim())).toEqual([]);
      expect(Object.keys(strings).filter((k) => !(k in en))).toEqual([]);
      expect(keys.filter((k) => k in strings && holes(strings[k]) !== holes(en[k]))).toEqual([]);
    });
  }
});
