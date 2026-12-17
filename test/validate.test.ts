import { describe, expect, it } from "vitest";
import { validateTrip } from "../services/api/validate.js";

const good = {
  email: "a@example.com",
  date: "2026-12-20",
  legs: [
    { trainNo: "12951", from: "mmct", to: "ndls" },
    { trainNo: "12004", from: "NDLS", to: "LKO" },
  ],
};
const run = (patch: object) => validateTrip({ ...good, ...patch }, "2026-12-17");

describe("validateTrip", () => {
  it("accepts a good trip", () => expect(run({}).ok).toBe(true));
  it("rejects a past date", () => expect(run({ date: "2026-12-16" }).ok).toBe(false));
  it("rejects an impossible date", () => expect(run({ date: "2027-02-30" }).ok).toBe(false));
  it("rejects one leg", () => expect(run({ legs: [good.legs[0]] }).ok).toBe(false));
  it("rejects legs that do not connect", () =>
    expect(run({ legs: [good.legs[0], { trainNo: "1", from: "BCT", to: "LKO" }] }).ok).toBe(false));
  it("rejects a null leg", () => expect(run({ legs: [null, null] }).ok).toBe(false));
});
