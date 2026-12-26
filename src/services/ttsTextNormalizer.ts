/**
 * Text normaliser inspired by indus-pocket-tts text normaliser.
 * Prepares Hindi, Hinglish, Bengali, and English text for clean, natural TTS speech:
 * - Strips markdown/URLs/raw symbols
 * - Expands currencies (₹, ৳, $, €), percentages, common abbreviations
 * - Converts standalone integers to readable words (Hindi/English)
 * - Normalizes whitespace & punctuation pauses
 */

const ONES_EN = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];

const TENS_EN = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
];

function intToEnglishWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n < 20) return ONES_EN[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    return r === 0 ? TENS_EN[t] : `${TENS_EN[t]} ${ONES_EN[r]}`;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return r === 0
      ? `${ONES_EN[h]} hundred`
      : `${ONES_EN[h]} hundred ${intToEnglishWords(r)}`;
  }
  if (n < 1000000) {
    const k = Math.floor(n / 1000);
    const r = n % 1000;
    return r === 0
      ? `${intToEnglishWords(k)} thousand`
      : `${intToEnglishWords(k)} thousand ${intToEnglishWords(r)}`;
  }
  return String(n);
}

const ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\bMr\./gi, 'Mister'],
  [/\bMrs\./gi, 'Misses'],
  [/\bDr\./gi, 'Doctor'],
  [/\bvs\./gi, 'versus'],
  [/\betc\./gi, 'et cetera'],
  [/\be\.g\./gi, 'for example'],
  [/\bi\.e\./gi, 'that is'],
  [/\bmsg\b/gi, 'message'],
  [/\bpls\b/gi, 'please'],
  [/\bplz\b/gi, 'please'],
  [/\bthx\b/gi, 'thanks'],
  [/\bapprox\./gi, 'approximately'],
  [/\bmin\b/gi, 'minutes'],
  [/\bsec\b/gi, 'seconds'],
  [/\bhr\b/gi, 'hour'],
  [/\bhrs\b/gi, 'hours'],
  [/\bkm\b/gi, 'kilometers'],
  [/\bGB\b/g, 'gigabytes'],
  [/\bMB\b/g, 'megabytes'],
  [/\bWi-?Fi\b/gi, 'Wi-Fi'],
  [/\bSMS\b/g, 'S M S'],
  [/\bOTP\b/g, 'O T P'],
  [/\bPDF\b/g, 'P D F'],
  [/\bAPK\b/g, 'A P K'],
];

export function normalizeTextForTts(input: string, lang: 'hi' | 'bn' | 'en' = 'hi'): string {
  if (!input) return '';
  let out = input;

  // Strip URLs
  out = out.replace(/https?:\/\/\S+/gi, ' link ');

  // Strip markdown formatting symbols
  out = out.replace(/[*_`~#>]+/g, ' ');
  out = out.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // Remove emojis so TTS never reads emoji descriptions aloud
  out = out.replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu,
    ''
  );

  // Currency expansion
  const rupeeWord = lang === 'hi' ? 'rupaye' : lang === 'bn' ? 'rupi' : 'rupees';
  const takaWord = lang === 'bn' ? 'টাকা' : 'taka';
  out = out.replace(/₹\s*(\d+(?:\.\d+)?)/g, `$1 ${rupeeWord}`);
  out = out.replace(/Rs\.?\s*(\d+(?:\.\d+)?)/gi, `$1 ${rupeeWord}`);
  out = out.replace(/৳\s*(\d+(?:\.\d+)?)/g, `$1 ${takaWord}`);
  out = out.replace(/\$\s*(\d+(?:\.\d+)?)/g, '$1 dollars');
  out = out.replace(/€\s*(\d+(?:\.\d+)?)/g, '$1 euros');

  // Percentages
  out = out.replace(/(\d+(?:\.\d+)?)\s*%/g, lang === 'hi' ? '$1 pratishat' : lang === 'bn' ? '$1 শতাংশ' : '$1 percent');

  // Time like 9:30 -> 9 30
  out = out.replace(/\b(\d{1,2}):(\d{2})\b/g, '$1 $2');

  // Abbreviations
  for (const [pattern, replacement] of ABBREVIATIONS) {
    out = out.replace(pattern, replacement);
  }

  // Standalone integers (up to 6 digits) for English TTS clarity
  if (lang === 'en') {
    out = out.replace(/\b(\d{1,6})\b/g, (_, numStr: string) => {
      const n = parseInt(numStr, 10);
      return Number.isNaN(n) ? numStr : intToEnglishWords(n);
    });
  }

  // Collapse repeated punctuation & whitespace
  out = out.replace(/[!?]{2,}/g, '!');
  out = out.replace(/\.{2,}/g, '.');
  out = out.replace(/\s+/g, ' ').trim();

  return out;
}
