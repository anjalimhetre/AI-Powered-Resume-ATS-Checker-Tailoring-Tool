// lib/text/sanitize.ts
/** Replace smart Unicode punctuation with ASCII equivalents and remove problematic characters */
export function normalizeTypography(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'") // single curly quotes
    .replace(/[\u201C\u201D]/g, '"') // double curly quotes
    .replace(/\u2013/g, '--') // en dash
    .replace(/\u2014/g, '---') // em dash
    .replace(/[\u2022\u2024\u2023\u2219]/g, '-') // bullet variants
    .replace(/\u2026/g, '...') // ellipsis
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ') // various spaces
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width chars
    .replace(/[\u007F-\u009F]/g, ''); // control chars
}
/** After normalizing, drop any characters outside Latin‑1 range (U+0000‑U+00FF) */
export function toLatin1Safe(s: string): string {
  const normalized = normalizeTypography(s);
  return normalized.replace(/[\u0100-\uFFFF]/g, '');
}
