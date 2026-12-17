import type { TafsirLanguage } from '../types/quran';

export const WHATSAPP_PDF_COUPON_MESSAGE =
  'আসসালামু আলাইকুম, আমি আমার পছন্দমতো কুরআন PDF এর নমুনা পাতা দেখতে এবং কুপন কোড নিতে চাচ্ছি।';

export const WHATSAPP_APP_HELP_MESSAGE =
  'আসসালামু আলাইকুম, তাদাব্বুর কুরআন অ্যাপ সম্পর্কে কিছু সহায়তা প্রয়োজন।';

export function getWhatsAppPdfCouponMessage(lang: TafsirLanguage): string {
  if (lang === 'en') {
    return 'Assalamu Alaikum, I would like to view sample pages and request a coupon code for the custom Quran PDF.';
  }
  if (lang === 'ar') {
    return 'السلام عليكم، أود مشاهدة صفحات عينة والحصول على رمز قسيمة لملف المصحف المخصص بصيغة PDF.';
  }
  if (lang === 'zh') {
    return '赛俩目，我想查看定制版《古兰经》PDF 样页并获取兑换码。';
  }
  return WHATSAPP_PDF_COUPON_MESSAGE;
}

export function getWhatsAppAppHelpMessage(lang: TafsirLanguage): string {
  if (lang === 'en') {
    return 'Assalamu Alaikum, I need some help with the Tadabbur Al-Quran app.';
  }
  if (lang === 'ar') {
    return 'السلام عليكم، أحتاج إلى بعض المساعدة بخصوص تطبيق تدبّر القرآن.';
  }
  if (lang === 'zh') {
    return '赛俩目，我需要关于《参悟古兰经》应用的帮助。';
  }
  return WHATSAPP_APP_HELP_MESSAGE;
}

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
