import { describe, expect, it } from "vitest";
import { illustrate } from "./slack";
import { toPayload, validateForm, type FormValues } from "./validate";
import { maskEmail } from "./trips";
import { humanMinutes, prettyDate } from "./format";

const good: FormValues = { email: "a@b.com", date: "2026-12-20", train1: "12951", from1: "mmct", to1: "ndls", train2: "12004", to2: "lko" };

describe("validateForm", () => {
  it("accepts a good form", () => expect(validateForm(good, "2026-12-20")).toEqual({}));
  it("rejects a past date", () => expect(validateForm(good, "2026-12-21").date).toBeTruthy());
  it("rejects bad train numbers and codes", () => {
    const e = validateForm({ ...good, train1: "123", to2: "L K" }, "2026-12-20");
    expect(e.train1).toBeTruthy();
    expect(e.to2).toBeTruthy();
  });
  it("rejects the same train twice", () => expect(validateForm({ ...good, train2: "12951" }, "2026-12-20").train2).toBeTruthy());
  it("rejects a leg that ends where it starts", () => expect(validateForm({ ...good, to1: "MMCT" }, "2026-12-20").to1).toBeTruthy());
});

describe("toPayload", () => {
  it("makes leg 2 start where leg 1 ends", () => {
    const p = toPayload(good);
    expect(p.legs[1].from).toBe(p.legs[0].to);
    expect(p.legs[0].from).toBe("MMCT");
  });
});

describe("illustrate", () => {
  it("is safe on time and at risk when late", () => {
    expect(illustrate(0, false)).toMatchObject({ slack: 8, level: "OK" });
    expect(illustrate(4, false).level).toBe("AT_RISK");
    expect(illustrate(0, true).slack).toBe(5);
    expect(illustrate(0, true).level).toBe("AT_RISK");
  });
});

describe("helpers", () => {
  it("masks emails", () => expect(maskEmail("sainikhil@gmail.com")).toMatch(/^s•+@gmail\.com$/));
  it("formats minutes", () => {
    expect(humanMinutes(45)).toBe("45 min");
    expect(humanMinutes(-75)).toBe("1 h 15 min");
  });
  it("formats the date without drifting", () => expect(prettyDate("2026-12-20")).toContain("20"));
});
