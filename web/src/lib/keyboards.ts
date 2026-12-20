import type { Script } from "../i18n/languages";

const BRAHMIC: Partial<Record<Script, number>> = {
  devanagari: 0x0900, bengali: 0x0980, gurmukhi: 0x0a00, gujarati: 0x0a80, oriya: 0x0b00,
  tamil: 0x0b80, telugu: 0x0c00, kannada: 0x0c80, malayalam: 0x0d00,
};
const assigned = (ch: string) => !/\p{Cn}/u.test(ch);
const range = (base: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(base + from + i)).filter(assigned);

export type KeyRows = { label: string; keys: string[] }[];

export function keyboardFor(script: Script): KeyRows | null {
  const base = BRAHMIC[script];
  if (base !== undefined) {
    return [
      { label: "vowels", keys: range(base, 0x05, 0x14) },
      { label: "consonants", keys: range(base, 0x15, 0x39) },
      { label: "signs", keys: [...range(base, 0x3e, 0x4d), ...range(base, 0x01, 0x03)] },
    ];
  }
  if (script === "arabic") {
    return [
      { label: "letters", keys: [..."ابپتٹثجچحخدڈذرڑزژسشصضطظعغفقکگلمنںوہھءیے"] },
      { label: "signs", keys: [..."آأؤئۓ", "\u064E", "\u0650", "\u064F", "\u0651", "\u0654"] },
    ];
  }
  return null;
}

// Vowel signs are shown on a dotted circle, as they attach to a letter
export const showKey = (k: string) => (/\p{M}/u.test(k) ? `\u25CC${k}` : k);
