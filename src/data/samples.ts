// Demo messages for the "try an example" buttons. Written for this project; not real messages.
export interface Sample { id: string; label: { ar: string; en: string }; text: string }

export const SAMPLES: Sample[] = [
  { id: 'bank', label: { ar: 'بنك', en: 'Bank' }, text: 'تنبيه: سيتم إيقاف حسابك خلال 24 ساعة. سجل الدخول الآن لتحديث بياناتك: http://alrajhi-secure-login.top/verify' },
  { id: 'parcel', label: { ar: 'شحنة', en: 'Parcel' }, text: 'شحنتك معلقة بسبب رسوم توصيل 9 ريال. ادفع الآن لإعادة الجدولة: bit.ly/3xYzAb' },
  { id: 'otp', label: { ar: 'رمز حقيقي', en: 'Real code' }, text: 'رمز التحقق الخاص بك هو 482913. لا تشاركه مع أحد. صالح لمدة 5 دقائق' },
  { id: 'family', label: { ar: 'قريب', en: 'Relative' }, text: 'Hi mum, this is my new number, I lost my phone. Can you send money today? I will explain later' },
  { id: 'friend', label: { ar: 'صديقة', en: 'Friend' }, text: 'هلا، وش رايك نتقابل بعد الصلاة في المجمع؟' },
];
