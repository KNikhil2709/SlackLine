// Other Brahmic scripts are derived from the Devanagari names letter by letter

export const HINDI: Record<string, string> = {
  NDLS: "नई दिल्ली", NZM: "हज़रत निज़ामुद्दीन", DLI: "पुरानी दिल्ली", ANVT: "आनंद विहार टर्मिनल",
  MMCT: "मुंबई सेंट्रल", CSMT: "छत्रपति शिवाजी महाराज टर्मिनस", LTT: "लोकमान्य तिलक टर्मिनस", PNVL: "पनवेल",
  LKO: "लखनऊ", LJN: "लखनऊ जंक्शन", CNB: "कानपुर सेंट्रल", ALD: "प्रयागराज जंक्शन", BSB: "वाराणसी जंक्शन",
  GKP: "गोरखपुर", PNBE: "पटना जंक्शन", HWH: "हावड़ा", SDAH: "सियालदह", KOAA: "कोलकाता",
  MAS: "चेन्नई सेंट्रल", MS: "चेन्नई एग्मोर", SBC: "बेंगलुरु", YPR: "यशवंतपुर",
  SC: "सिकंदराबाद", HYB: "हैदराबाद", KCG: "काचीगुडा", BZA: "विजयवाड़ा",
  VSKP: "विशाखापत्तनम", NGP: "नागपुर", BPL: "भोपाल", ET: "इटारसी", JBP: "जबलपुर",
  ADI: "अहमदाबाद", BRC: "वडोदरा", ST: "सूरत", PUNE: "पुणे", JP: "जयपुर", JU: "जोधपुर",
  AII: "अजमेर", ASR: "अमृतसर", CDG: "चंडीगढ़", UMB: "अंबाला कैंट", LDH: "लुधियाना",
  GWL: "ग्वालियर", AGC: "आगरा कैंट", MTJ: "मथुरा", JHS: "झांसी", KOTA: "कोटा", RTM: "रतलाम",
  BE: "बरेली", MB: "मुरादाबाद", DDN: "देहरादून", HW: "हरिद्वार", ERS: "एर्णाकुलम",
  TVC: "तिरुवनंतपुरम", CBE: "कोयंबटूर", MDU: "मदुरै", GHY: "गुवाहाटी",
  RNC: "रांची", BBS: "भुवनेश्वर", R: "रायपुर", TDL: "टुंडला",
};

export const URDU: Record<string, string> = {
  NDLS: "نئی دہلی", NZM: "حضرت نظام الدین", DLI: "پرانی دہلی", ANVT: "آنند وہار",
  MMCT: "ممبئی سینٹرل", CSMT: "چھترپتی شیواجی ٹرمینس", LTT: "لوکمانیہ تلک ٹرمینس", PNVL: "پنویل",
  LKO: "لکھنؤ", LJN: "لکھنؤ جنکشن", CNB: "کانپور سینٹرل", ALD: "پریاگ راج", BSB: "وارانسی",
  GKP: "گورکھپور", PNBE: "پٹنہ", HWH: "ہاوڑہ", SDAH: "سیالدہ", KOAA: "کولکاتا",
  MAS: "چنئی سینٹرل", MS: "چنئی ایگمور", SBC: "بنگلورو", YPR: "یشونت پور",
  SC: "سکندرآباد", HYB: "حیدرآباد", KCG: "کاچی گوڑہ", BZA: "وجے واڑہ",
  VSKP: "وشاکھاپٹنم", NGP: "ناگپور", BPL: "بھوپال", ET: "اٹارسی", JBP: "جبلپور",
  ADI: "احمد آباد", BRC: "وڈودرا", ST: "سورت", PUNE: "پونے", JP: "جے پور", JU: "جودھپور",
  AII: "اجمیر", ASR: "امرتسر", CDG: "چندی گڑھ", UMB: "انبالہ", LDH: "لدھیانہ",
  GWL: "گوالیار", AGC: "آگرہ", MTJ: "متھرا", JHS: "جھانسی", KOTA: "کوٹا", RTM: "رتلام",
  BE: "بریلی", MB: "مرادآباد", DDN: "دہرادون", HW: "ہریدوار", ERS: "ارناکولم",
  TVC: "ترواننت پورم", CBE: "کوئمبٹور", MDU: "مدورائی", GHY: "گواہاٹی",
  RNC: "رانچی", BBS: "بھوبنیشور", R: "رائے پور", TDL: "ٹنڈلا",
};

const BLOCK: Record<string, number> = {
  bengali: 0x0980, gurmukhi: 0x0a00, gujarati: 0x0a80, oriya: 0x0b00,
  tamil: 0x0b80, telugu: 0x0c00, kannada: 0x0c80, malayalam: 0x0d00,
};
// Tamil has no voiced or aspirated stops: use the nearest letter it has
const TAMIL_NEAREST: Record<string, string> = {
  ख: "क", ग: "क", घ: "क", छ: "च", झ: "ज", ठ: "ट", ड: "ट", ढ: "ट", थ: "त", द: "त", ध: "त",
  फ: "प", ब: "प", भ: "प", श: "ष", ऋ: "र", "़": "",
};

export function fromDevanagari(text: string, script: string): string {
  const base = BLOCK[script];
  if (!base) return text;
  let out = "";
  for (const ch of text.normalize("NFD")) {
    const c = script === "tamil" ? (TAMIL_NEAREST[ch] ?? ch) : ch;
    const cp = c.codePointAt(0) ?? 0;
    if (cp >= 0x0900 && cp <= 0x097f) {
      const mapped = String.fromCodePoint(base + (cp - 0x0900));
      out += /\p{Cn}/u.test(mapped) ? c : mapped;
    } else out += c;
  }
  return out.normalize("NFC");
}

export function nativeName(code: string, script: string): string | undefined {
  if (script === "devanagari") return HINDI[code];
  if (script === "arabic") return URDU[code];
  if (BLOCK[script] && HINDI[code]) return fromDevanagari(HINDI[code], script);
  return undefined;
}

const SCRIPTS = ["devanagari", "arabic", ...Object.keys(BLOCK)];
const squash = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/[\s.\-'़ًٌٍَُِّْ]/g, "");

export function searchStations(query: string, english: Record<string, string>): string[] {
  const q = squash(query);
  if (q.length < 2) return [];
  const hits = new Set<string>();
  for (const code of Object.keys(english)) {
    if (squash(code).startsWith(q) || squash(english[code]).includes(q)) hits.add(code);
    for (const sc of SCRIPTS) {
      const n = nativeName(code, sc);
      if (n && squash(n).includes(q)) hits.add(code);
    }
  }
  return [...hits].slice(0, 8);
}
