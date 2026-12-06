/**
 * Helpers for extracting clean sentence-boundary short descriptions from
 * full product descriptions and detecting 200-char mid-word cutoffs.
 */

export type ShortDescriptionLocale = 'en' | 'my' | 'zh';

const ABBREVIATIONS = /(?:^|\s)(?:e\.g|i\.e|no|approx|vs|etc|st|mr|ms|dr|inc|ltd)$/i;

export function stripHtml(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitLatinSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;

    const prev = text[i - 1] ?? '';
    const next = text[i + 1] ?? '';

    // Skip decimal numbers such as 1.5m or 0.08m³
    if (ch === '.' && /\d/.test(prev) && /\d/.test(next)) {
      continue;
    }

    // Sentence terminates only at end of string or before whitespace
    if (next !== '' && !/\s/.test(next)) {
      continue;
    }

    // Skip common abbreviations ending with '.'
    if (ch === '.' && ABBREVIATIONS.test(text.slice(start, i))) {
      continue;
    }

    const sentence = text.slice(start, i + 1).trim();
    if (sentence) {
      sentences.push(sentence);
    }
    start = i + 1;
  }

  const tail = text.slice(start).trim();
  if (tail) {
    sentences.push(tail);
  }

  return sentences;
}

function splitCjkSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '。' && ch !== '！' && ch !== '？') continue;
    const sentence = text.slice(start, i + 1).trim();
    if (sentence) {
      sentences.push(sentence);
    }
    start = i + 1;
  }

  const tail = text.slice(start).trim();
  if (tail) {
    sentences.push(tail);
  }

  return sentences;
}

/**
 * Extract 1–2 complete sentences from a full description without slicing mid-word.
 */
export function extractShortDescription(
  description: string | null | undefined,
  locale: ShortDescriptionLocale = 'en',
  maxLen = locale === 'zh' ? 130 : 260
): string | null {
  const plain = stripHtml(description);
  if (!plain) return null;
  if (plain.length <= maxLen) return plain;

  const isZh = locale === 'zh';
  const sentences = isZh ? splitCjkSentences(plain) : splitLatinSentences(plain);
  const shortFirstThreshold = isZh ? 55 : 110;
  const separator = isZh ? '' : ' ';

  let out = sentences[0] || plain;
  if (
    out.length < shortFirstThreshold &&
    sentences[1] &&
    out.length + separator.length + sentences[1].length <= maxLen
  ) {
    out = `${out}${separator}${sentences[1]}`;
  }

  if (out.length <= maxLen) {
    return out;
  }

  if (isZh) {
    return `${out.slice(0, maxLen - 1).trimEnd()}…`;
  }

  const cut = out
    .slice(0, maxLen - 1)
    .replace(/\s+\S*$/, '')
    .replace(/[,;:\-]+$/, '')
    .trimEnd();

  return cut ? `${cut}…` : `${out.slice(0, maxLen - 1)}…`;
}

/**
 * Detect whether `shortDesc` was mechanically truncated mid-sentence/mid-word
 * (e.g. legacy `[:200]` slice of `description`) or is missing while `fullDesc` exists.
 */
export function isTruncatedShortDescription(
  shortDesc: string | null | undefined,
  fullDesc: string | null | undefined
): boolean {
  const sd = stripHtml(shortDesc);
  const fd = stripHtml(fullDesc);

  if (!fd) return false;
  if (!sd) return true;

  if (sd.length >= 195 && sd.length <= 205 && !/[.!?。！？…]$/.test(sd)) {
    return fd.startsWith(sd) && fd.length > sd.length;
  }

  return false;
}

/**
 * Returns true if `shortDesc` is empty or is a clean prefix of `fullDesc`,
 * meaning localized `short_description` can be deterministically derived
 * from the translated full `description` rather than translated separately.
 */
export function isPrefixOfDescription(
  shortDesc: string | null | undefined,
  fullDesc: string | null | undefined
): boolean {
  const sd = stripHtml(shortDesc);
  const fd = stripHtml(fullDesc);
  if (!sd) return true;
  if (!fd) return false;
  return fd.startsWith(sd);
}
