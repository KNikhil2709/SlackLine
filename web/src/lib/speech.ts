export function speechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export function pickVoice(voices: SpeechSynthesisVoice[], wanted: string[]) {
  const norm = (s: string) => s.toLowerCase().replace("_", "-");
  for (const tag of wanted) {
    const t = norm(tag);
    const exact = voices.find((v) => norm(v.lang) === t);
    if (exact) return exact;
    const base = voices.find((v) => norm(v.lang).split("-")[0] === t.split("-")[0]);
    if (base) return base;
  }
  return undefined;
}

// Returns false when the device has no voice for the language
export async function speak(text: string, wanted: string[], onEnd?: () => void): Promise<boolean> {
  if (!speechSupported()) return false;
  const voice = pickVoice(await loadVoices(), wanted);
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.95;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
