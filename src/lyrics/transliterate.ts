/**
 * Tamil → Tanglish transliteration (Phase 2, server copy).
 *
 * Identical algorithm to yzh/src/utils/transliterate.ts — purposefully
 * duplicated (no shared package between the Drive-hosted frontend and
 * backend) so GET /lyrics/romanized can serve cached romanized LRC to any
 * client. Keep the mapping tables in sync.
 */

const INDEPENDENT_VOWELS: Record<string, string> = {
  'அ': 'a',
  'ஆ': 'aa',
  'இ': 'i',
  'ஈ': 'ii',
  'உ': 'u',
  'ஊ': 'uu',
  'எ': 'e',
  'ஏ': 'ee',
  'ஐ': 'ai',
  'ஒ': 'o',
  'ஓ': 'oo',
  'ஔ': 'au',
  'ஃ': 'q', // aytham
  'ௐ': 'om', // Tamil om
};

const CONSONANTS: Record<string, string> = {
  'க': 'k',
  'ங': 'ng',
  'ச': 's',
  'ஞ': 'nj',
  'ட': 't',
  'ண': 'n',
  'த': 'th',
  'ந': 'n',
  'ப': 'p',
  'ம': 'm',
  'ய': 'y',
  'ர': 'r',
  'ல': 'l',
  'வ': 'v',
  'ழ': 'zh',
  'ள': 'l',
  'ற': 'r',
  'ன': 'n',
  // Grantha (Sanskrit loans)
  'ஜ': 'j',
  'ஶ': 'sh',
  'ஷ': 'sh',
  'ஸ': 's',
  'ஹ': 'h',
};

/** Dependent vowel signs → the vowel they contribute after a consonant. */
const VOWEL_SIGNS: Record<string, string> = {
  'ா': 'aa',
  'ி': 'i',
  'ீ': 'ii',
  'ு': 'u',
  'ூ': 'uu',
  'ெ': 'e',
  'ே': 'ee',
  'ை': 'ai',
  'ொ': 'o',
  'ோ': 'oo',
  'ௌ': 'au',
  'ௗ': 'au', // au length mark (rare)
};

const PULLI = '்'; // virama: kills the inherent 'a'

const TAMIL_DIGITS: Record<string, string> = {
  '௦': '0',
  '௧': '1',
  '௨': '2',
  '௩': '3',
  '௪': '4',
  '௫': '5',
  '௬': '6',
  '௭': '7',
  '௮': '8',
  '௯': '9',
};

const TAMIL_RANGE = /[஀-௿]/;

/** True when the text contains any Tamil-script character. */
export function hasTamil(text: string): boolean {
  if (!text) return false;
  return TAMIL_RANGE.test(text);
}

/**
 * Romanize Tamil script to Tanglish. Latin text, digits, punctuation and
 * whitespace pass through untouched, so mixed lines ("Track 2 — காதல்")
 * transliterate safely.
 */
export function transliterate(input: string): string {
  if (!input) return '';
  // NFC folds decomposed vowel signs (ெ + ா) into precomposed (ொ) so the
  // tables below see one code point per sign.
  const text = typeof input.normalize === 'function' ? input.normalize('NFC') : input;
  const chars = Array.from(text);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    const vowel = INDEPENDENT_VOWELS[ch];
    if (vowel !== undefined) {
      out += vowel;
      continue;
    }

    const digit = TAMIL_DIGITS[ch];
    if (digit !== undefined) {
      out += digit;
      continue;
    }

    const base = CONSONANTS[ch];
    if (base !== undefined) {
      const next = chars[i + 1];
      if (next === PULLI) {
        // Pure consonant: no inherent 'a' ("க்" → "k").
        out += base;
        i++;
      } else if (next !== undefined && VOWEL_SIGNS[next] !== undefined) {
        out += base + VOWEL_SIGNS[next];
        i++;
      } else {
        // Bare consonant carries the inherent 'a' ("க" → "ka").
        out += base + 'a';
      }
      continue;
    }

    // Stray vowel sign / pulli without a preceding consonant (shouldn't
    // happen in well-formed text): emit the vowel, drop the pulli.
    const stray = VOWEL_SIGNS[ch];
    if (stray !== undefined) {
      out += stray;
      continue;
    }
    if (ch === PULLI) continue;

    out += ch;
  }

  return out;
}

const NUL = '\u0000';

/**
 * Romanize an LRC blob while preserving every [mm:ss.xx] line tag and
 * <mm:ss.xx> word tag byte-for-byte, so timings survive transliteration.
 * Tags hide behind NUL sentinels (transliterate() passes NUL + ASCII
 * digits through untouched, and real lyrics never contain NUL).
 */
export function romanizeLrc(lrc: string): string {
  if (!lrc) return '';
  const tokens: string[] = [];
  const masked = lrc.replace(
    /\[[^\]\n]*\]|<[^>\n]*>/g,
    (m) => NUL + String(tokens.push(m) - 1) + NUL,
  );
  const roman = transliterate(masked);
  return roman.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => tokens[Number(i)] ?? '');
}
