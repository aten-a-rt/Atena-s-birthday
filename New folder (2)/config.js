// ============================================
//  تنظیمات سایت — فقط این فایل رو ویرایش کن
// ============================================

const CONFIG = {
  // --- مشخصات صاحب تولد ---
  name: "Atena",

  // تاریخ تولد (سال، ماه، روز، ساعت، دقیقه)
  // مثال: 15 دسامبر 2026 ساعت 00:00
  birthday: {
    year: 2026,
    month: 12,   // 1 = ژانویه ... 12 = دسامبر
    day: 15,
    hour: 0,
    minute: 0,
    second: 0
  },

  // --- متن‌ها (فعلاً placeholder) ---
  texts: {
    welcomeTitle: "متن خوشامدگویی...",
    welcomeSubtitle: "متن خوشامدگویی...",
    beforeBirthdayMessage: "متن خوشامدگویی...",
    afterBirthdayMessage: "متن خوشامدگویی..."
  },

  // --- استیکرها ---
  stickers: ["🎂", "🎈", "🎁", "🌸", "⭐", "💌", "🌙", "☀️", "🦋", "🍰", "🎉", "💖"],

  // --- موزیک (فعلاً خالی) ---
  musicUrl: "Minutes.mp3",

  // --- Supabase ---
  supabase: {
    url: "https://qlshwggzzksmyxodrnok.supabase.co",
    key: "sb_publishable_fLfp4p7Ffnx_6eIZ9BxR9A_yswyXxo5"
  }
};