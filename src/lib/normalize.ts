// Text clean-up shared by the rules and the classifier.
// Arabic is written in many equivalent ways (with/without diacritics, alef variants...),
// so we map everything to one simple form before comparing.

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EXT_ARABIC_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function normalize(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFKC')) {
    const a = ARABIC_INDIC.indexOf(ch);
    const b = EXT_ARABIC_INDIC.indexOf(ch);
    if (a >= 0) out += String(a);
    else if (b >= 0) out += String(b);
    else out += ch;
  }
  return out
    .replace(/[ً-ٰٟـ]/g, '') // diacritics and tatweel
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export type Lang = 'ar' | 'en';

/** Rough language guess: more Arabic letters than Latin letters means Arabic. */
export function detectLang(text: string): Lang {
  const ar = (text.match(/[؀-ۿ]/g) ?? []).length;
  const en = (text.match(/[a-zA-Z]/g) ?? []).length;
  return ar >= en ? 'ar' : 'en';
}

/**
 * Words for the classifier. Links and long numbers are replaced by placeholders so the model learns
 * "has a link" instead of memorising one particular address.
 */
export function tokenize(text: string): string[] {
  const cleaned = normalize(text)
    .replace(/(?:https?:\/\/|www\.)\S+/g, ' urltoken ')
    .replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:com|net|org|sa|info|top|xyz|icu|click|cc|vip|site|online|live|shop|club|link|ly|gl|co)(?:\/\S*)?/g, ' urltoken ')
    .replace(/\d{4,}/g, ' numtoken ');
  const words = cleaned.match(/[\p{L}]+|\d+/gu) ?? [];
  return words.filter((w) => w.length > 1 || /\d/.test(w));
}
