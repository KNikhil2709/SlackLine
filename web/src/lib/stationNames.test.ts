import { describe, expect, it } from "vitest";
import { STATIONS } from "./stations";
import { fromDevanagari, nativeName, searchStations } from "./stationNames";

describe("station search in Indian scripts", () => {
  it("finds Lucknow from Hindi, Urdu, Bengali, Tamil and English", () => {
    expect(searchStations("लखनऊ", STATIONS)).toEqual(expect.arrayContaining(["LKO", "LJN"]));
    expect(searchStations("لکھنؤ", STATIONS)).toEqual(expect.arrayContaining(["LKO"]));
    expect(searchStations(nativeName("LKO", "bengali")!, STATIONS)).toContain("LKO");
    expect(searchStations(nativeName("NDLS", "tamil")!, STATIONS)).toContain("NDLS");
    expect(searchStations("luck", STATIONS)).toEqual(expect.arrayContaining(["LKO", "LJN"]));
    expect(searchStations("ndls", STATIONS)).toEqual(["NDLS"]);
  });
  it("converts Devanagari to other scripts", () => {
    expect(fromDevanagari("पटना", "bengali")).toBe("পটনা");
    expect(fromDevanagari("पटना", "gujarati")).toBe("પટના");
    expect(fromDevanagari("पटना", "telugu")).toBe("పటనా");
  });
  it("has Hindi and Urdu names for every suggested station", () => {
    for (const code of Object.keys(STATIONS)) {
      expect(nativeName(code, "devanagari"), code).toBeTruthy();
      expect(nativeName(code, "arabic"), code).toBeTruthy();
    }
  });
  it("needs at least two letters", () => expect(searchStations("ल", STATIONS)).toEqual([]));
});
