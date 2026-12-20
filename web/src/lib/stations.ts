// Display names for common station codes. Used for labels and suggestions only:
// SlackLine never rejects a code just because it is missing here.
export const STATIONS: Record<string, string> = {
  NDLS: "New Delhi", NZM: "Hazrat Nizamuddin", DLI: "Old Delhi", ANVT: "Anand Vihar Terminal",
  MMCT: "Mumbai Central", CSMT: "Mumbai CSMT", LTT: "Lokmanya Tilak Terminus", PNVL: "Panvel",
  LKO: "Lucknow NR", LJN: "Lucknow Jn", CNB: "Kanpur Central", ALD: "Prayagraj Jn", BSB: "Varanasi Jn",
  GKP: "Gorakhpur Jn", PNBE: "Patna Jn", HWH: "Howrah Jn", SDAH: "Sealdah", KOAA: "Kolkata",
  MAS: "Chennai Central", MS: "Chennai Egmore", SBC: "KSR Bengaluru", YPR: "Yesvantpur Jn",
  SC: "Secunderabad Jn", HYB: "Hyderabad Deccan", KCG: "Kacheguda", BZA: "Vijayawada Jn",
  VSKP: "Visakhapatnam", NGP: "Nagpur", BPL: "Bhopal Jn", ET: "Itarsi Jn", JBP: "Jabalpur",
  ADI: "Ahmedabad Jn", BRC: "Vadodara Jn", ST: "Surat", PUNE: "Pune Jn", JP: "Jaipur", JU: "Jodhpur Jn",
  AII: "Ajmer Jn", ASR: "Amritsar Jn", CDG: "Chandigarh", UMB: "Ambala Cantt", LDH: "Ludhiana Jn",
  GWL: "Gwalior", AGC: "Agra Cantt", MTJ: "Mathura Jn", JHS: "Jhansi Jn", KOTA: "Kota Jn", RTM: "Ratlam Jn",
  BE: "Bareilly", MB: "Moradabad", DDN: "Dehradun", HW: "Haridwar Jn", ERS: "Ernakulam Jn",
  TVC: "Thiruvananthapuram Central", CBE: "Coimbatore Jn", MDU: "Madurai Jn", GHY: "Guwahati",
  RNC: "Ranchi", BBS: "Bhubaneswar", R: "Raipur Jn", TDL: "Tundla Jn",
};

export const stationName = (code: string) => STATIONS[code.trim().toUpperCase()];
export const STATION_OPTIONS = Object.entries(STATIONS).map(([code, name]) => ({ code, name }));
