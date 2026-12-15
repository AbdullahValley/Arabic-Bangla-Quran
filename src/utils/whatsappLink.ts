export const WHATSAPP_PDF_COUPON_MESSAGE =
  'আসসালামু আলাইকুম, আমি আমার পছন্দমতো কুরআন PDF এর নমুনা পাতা দেখতে এবং কুপন কোড নিতে চাচ্ছি।';

export const WHATSAPP_APP_HELP_MESSAGE =
  'আসসালামু আলাইকুম, তাদাব্বুর কুরআন অ্যাপ সম্পর্কে কিছু সহায়তা প্রয়োজন।';

export function buildWhatsAppDeepLink(prefillMessage: string): {
  href: string;
  openInNewTab: boolean;
} {
  const encodedText = encodeURIComponent(prefillMessage);
  const universalUrl = `https://wa.me/GoAbdullah?text=${encodedText}`;

  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
    const androidIntentUrl = `intent://wa.me/GoAbdullah?text=${encodedText}#Intent;scheme=https;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(
      universalUrl
    )};end`;
    return { href: androidIntentUrl, openInNewTab: false };
  }

  return { href: universalUrl, openInNewTab: true };
}
