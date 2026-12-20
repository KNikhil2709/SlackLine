export type Script =
  | "latin" | "devanagari" | "bengali" | "gujarati" | "gurmukhi" | "oriya" | "tamil"
  | "telugu" | "kannada" | "malayalam" | "arabic";

export type Language = {
  code: string;      // BCP 47 tag, also used for <html lang>
  native: string;    // name in its own script, shown in the picker
  english: string;
  script: Script;
  rtl?: boolean;
  voices: string[];  // speech voices to try, best first; English is always the last resort
};

export const LANGUAGES: Language[] = [
  { code: "en", native: "English", english: "English", script: "latin", voices: ["en-IN", "en"] },
  { code: "as", native: "অসমীয়া", english: "Assamese", script: "bengali", voices: ["as-IN", "bn-IN"] },
  { code: "bn", native: "বাংলা", english: "Bengali", script: "bengali", voices: ["bn-IN", "bn"] },
  { code: "gu", native: "ગુજરાતી", english: "Gujarati", script: "gujarati", voices: ["gu-IN", "gu"] },
  { code: "hi", native: "हिन्दी", english: "Hindi", script: "devanagari", voices: ["hi-IN", "hi"] },
  { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", script: "kannada", voices: ["kn-IN", "kn"] },
  { code: "ml", native: "മലയാളം", english: "Malayalam", script: "malayalam", voices: ["ml-IN", "ml"] },
  { code: "mr", native: "मराठी", english: "Marathi", script: "devanagari", voices: ["mr-IN", "mr", "hi-IN"] },
  { code: "ne", native: "नेपाली", english: "Nepali", script: "devanagari", voices: ["ne-NP", "ne-IN", "hi-IN"] },
  { code: "or", native: "ଓଡ଼ିଆ", english: "Odia", script: "oriya", voices: ["or-IN", "or"] },
  { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi", script: "gurmukhi", voices: ["pa-IN", "pa"] },
  { code: "ta", native: "தமிழ்", english: "Tamil", script: "tamil", voices: ["ta-IN", "ta"] },
  { code: "te", native: "తెలుగు", english: "Telugu", script: "telugu", voices: ["te-IN", "te"] },
  { code: "ur", native: "اردو", english: "Urdu", script: "arabic", rtl: true, voices: ["ur-IN", "ur-PK", "ur"] },
];

export const DEFAULT_LANG = "en";
export const byCode = (code: string) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
