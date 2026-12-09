import { toEnglishDigits } from './quranMerge';

export const PDF_COUPON_CODES: readonly string[] = [
  '516071',
  '352408',
  '533966',
  '257066',
  '733896',
  '421737',
  '451431',
  '331976',
  '210811',
  '259847',
];

export const PDF_PRINT_SECRET_PASSWORD = 'Allah426194';

const STORAGE_USED_PDF_COUPONS = 'quran_used_pdf_coupons_v1';

export function sanitizeCouponDigits(raw: string): string {
  return toEnglishDigits(raw).replace(/\D/g, '').slice(0, 6);
}

export function getUsedPdfCoupons(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_USED_PDF_COUPONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function markPdfCouponUsed(code: string): void {
  const clean = sanitizeCouponDigits(code);
  if (clean.length !== 6) return;
  try {
    const existing = getUsedPdfCoupons();
    if (!existing.includes(clean)) {
      localStorage.setItem(
        STORAGE_USED_PDF_COUPONS,
        JSON.stringify([...existing, clean])
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

export type CouponValidationResult =
  | { valid: true; normalized: string }
  | { valid: false; normalized: string; reason: 'empty' | 'format' | 'invalid' | 'used' };

export function validatePdfCoupon(raw: string): CouponValidationResult {
  const normalized = sanitizeCouponDigits(raw);
  if (!normalized) {
    return { valid: false, normalized, reason: 'empty' };
  }
  if (normalized.length !== 6) {
    return { valid: false, normalized, reason: 'format' };
  }
  if (!PDF_COUPON_CODES.includes(normalized)) {
    return { valid: false, normalized, reason: 'invalid' };
  }
  if (getUsedPdfCoupons().includes(normalized)) {
    return { valid: false, normalized, reason: 'used' };
  }
  return { valid: true, normalized };
}
