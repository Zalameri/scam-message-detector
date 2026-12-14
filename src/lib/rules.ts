// Hand-written rules. Each rule is a list of phrases (Arabic and English) that scam messages often use,
// a weight (how suspicious it is on its own, 0..1) and a plain-language explanation for the user.
// Phrases are normalised with the same function as the message, so spelling variants still match.
import { normalize } from './normalize.ts';
import type { UrlFlag } from './urls.ts';

export interface Rule {
  id: string;
  weight: number;
  phrases: string[];
  title: { ar: string; en: string };
  why: { ar: string; en: string };
}

export const RULES: Rule[] = [
  {
    id: 'urgency', weight: 0.25,
    phrases: ['فورا', 'عاجل', 'خلال 24 ساعه', 'خلال ٢٤ ساعه', 'اخر فرصه', 'قبل ان ينتهي', 'ينتهي اليوم', 'immediately', 'urgent', 'within 24 hours', 'final notice', 'act now', 'last chance', 'expires today', 'right away'],
    title: { ar: 'استعجال', en: 'Pressure to act fast' },
    why: { ar: 'المحتالون يستعجلونك عشان ما تفكر ولا تسأل أحد.', en: 'Scammers rush you so you do not stop to think or ask someone.' },
  },
  {
    id: 'account-threat', weight: 0.35,
    phrases: ['سيتم ايقاف', 'سيتم تعليق', 'تم تعليق', 'حسابك موقوف', 'تجميد حسابك', 'سيتم تجميد', 'تم ايقاف حسابك', 'نشاط مشبوه', 'account will be', 'account has been suspended', 'account is locked', 'unusual activity', 'suspended', 'will be blocked', 'access limited'],
    title: { ar: 'تهديد بإيقاف الحساب', en: 'Threat to block your account' },
    why: { ar: 'الجهات الرسمية ما تهددك بإيقاف حسابك برسالة فيها رابط.', en: 'Real banks and services do not threaten you with a link in a text message.' },
  },
  {
    id: 'asks-secrets', weight: 0.5,
    phrases: ['ارسل رمز', 'ارسل الرمز', 'ارسل لي الرمز', 'ارسل لنا رمز', 'ارسل لنا الرمز', 'ارسل لنا كود', 'رمز التحقق المكون', 'الرمز اللي وصلك', 'الرمز الذي وصلك', 'وصلك بالغلط', 'send me the code', 'code by mistake', 'sent to you by mistake', 'زودنا برمز', 'زودنا بالرمز', 'ادخل رمز', 'ادخل الرقم السري', 'اكتب رمز', 'تاكيد بياناتك', 'تحديث بياناتك', 'حدث بياناتك', 'تحديث بيانات', 'رقم البطاقه', 'بيانات بطاقتك', 'بيانات البطاقه', 'ادخل بيانات', 'رقم الحساب والرمز', 'send us the code', 'reply with the code', 'send the code', 'enter your card', 'confirm your details', 'update your information', 'verify your identity', 'verify your account', 'card number', 'share your otp', 'your pin'],
    title: { ar: 'يطلب رمزًا أو بياناتك السرية', en: 'Asks for a code or secret details' },
    why: { ar: 'البنوك وأبشر ما تطلب منك الرمز أو الرقم السري أو بيانات البطاقة أبدًا.', en: 'Banks and government services never ask for your code, PIN or card details.' },
  },
  {
    id: 'prize', weight: 0.45,
    phrases: ['مبروك', 'فزت', 'ربحت', 'جايزه', 'جائزه', 'سحب على', 'هديه مجانيه', 'you won', 'congratulations', 'winner', 'prize', 'lottery', 'free gift', 'claim your', 'reward'],
    title: { ar: 'جائزة أو هدية', en: 'Prize or free gift' },
    why: { ar: 'ما تقدرين تفوزين بسحب ما اشتركتي فيه. الجوائز المفاجئة طُعم للاحتيال.', en: 'You cannot win a draw you never entered. Surprise prizes are bait.' },
  },
  {
    id: 'delivery', weight: 0.3,
    phrases: ['رسوم التوصيل', 'رسوم جمركيه', 'تعذر التوصيل', 'تعذر تسليم', 'عنوانك غير مكتمل', 'delivery fee', 'customs fee', 'could not be delivered', 'redeliver', 'failed delivery', 'address is incomplete'],
    title: { ar: 'رسوم شحنة أو توصيل', en: 'Delivery or customs fee' },
    why: { ar: 'رسائل «طردك معلق» مع رابط من أشهر أساليب الاحتيال. افتحي تطبيق شركة الشحن بنفسك.', en: '"Your parcel is on hold" with a link is a very common trick. Open the courier app yourself.' },
  },
  {
    // A plain mention of a parcel is normal ("your package was delivered"); it only adds a little on its own.
    // Fees, failed deliveries and incomplete addresses are in the stronger 'delivery' rule above.
    id: 'parcel-mention', weight: 0.15,
    phrases: ['طردك', 'شحنتك', 'your package', 'your parcel', 'your order has shipped'],
    title: { ar: 'تذكر طردًا أو شحنة', en: 'Mentions a parcel' },
    why: { ar: 'رسائل الشحن تُقلَّد كثيرًا؛ إذا وصلك رابط، افتحي تطبيق شركة الشحن بنفسك.', en: 'Parcel messages are often imitated; if a link is included, open the courier app yourself.' },
  },
  {
    id: 'money', weight: 0.3,
    phrases: ['حول مبلغ', 'تحويل مبلغ', 'ارسل مبلغ', 'حوالتك', 'بطاقات هديه', 'بطاقه شحن', 'بيتكوين', 'wire transfer', 'transfer the money', 'send money', 'gift card', 'bitcoin', 'crypto', 'western union'],
    title: { ar: 'طلب تحويل أو بطاقات شحن', en: 'Asks you to send money or gift cards' },
    why: { ar: 'طلب تحويل مال أو بطاقات شحن لشخص ما تعرفينه علامة خطر كبيرة.', en: 'Being asked to send money or gift cards to someone you do not know is a big warning sign.' },
  },
  {
    id: 'impersonation', weight: 0.2,
    phrases: ['ابشر', 'نفاذ', 'وزاره الداخليه', 'وزاره الصحه', 'الزكاه والضريبه', 'التامينات الاجتماعيه', 'حساب المواطن', 'توكلنا', 'مصرف الراجحي', 'البنك الاهلي', 'البنك السعودي', 'بنك الرياض', 'مخالفه مروريه', 'مخالفه', 'غرامه', 'absher', 'nafath', 'your bank', 'tax authority', 'overdue', 'penalty', 'fine'],
    title: { ar: 'ينتحل جهة رسمية', en: 'Pretends to be a bank or government office' },
    why: { ar: 'يذكر جهة معروفة عشان تثقين فيه. تأكدي بالاتصال بالرقم الرسمي أو من التطبيق نفسه.', en: 'Names a trusted organisation to gain your trust. Check through its official app or phone number.' },
  },
  {
    id: 'easy-money', weight: 0.4,
    phrases: ['ربح يومي', 'راتب يصل', 'راتب يومي', 'وظيفه من المنزل', 'ضعف المبلغ', 'ارباح مضمونه', 'ربح مضمون', 'عوائد مضمونه', 'استثمار مضمون', 'guaranteed profit', 'risk-free profit', 'اربح', 'work from home', 'earn $', 'guaranteed returns', 'double your money', 'investment opportunity', 'easy money', 'no experience needed', 'بدون خبره', 'بدون مؤهل', 'بدون شهاده', 'راتب اسبوعي', 'اسبوعيا بدون', 'earn weekly', 'no skills needed', 'لكل مهمه', 'تقييم المنتجات', 'استرداد مبلغ', 'منحه دراسيه'],
    title: { ar: 'ربح سهل أو وظيفة مغرية', en: 'Too-good-to-be-true money or job' },
    why: { ar: 'الأرباح المضمونة والوظائف السهلة غالبًا فخ لسحب مالك أو بياناتك.', en: 'Guaranteed profits and effortless jobs are usually traps for your money or data.' },
  },
  {
    id: 'click-call', weight: 0.2,
    phrases: ['اضغط', 'اضغطي', 'اضغط هنا', 'سجل الدخول', 'تحقق الان', 'ادخل على الرابط', 'عبر الرابط', 'click', 'tap the link', 'log in', 'login', 'verify now', 'follow the link', 'visit the link', 'tap here'],
    title: { ar: 'يطلب منك الضغط على رابط', en: 'Tells you to tap a link' },
    why: { ar: 'الضغط على روابط الرسائل هو الطريقة الأكثر شيوعًا لسرقة الحسابات.', en: 'Tapping links in messages is the most common way accounts get stolen.' },
  },
  {
    id: 'off-platform', weight: 0.25,
    phrases: ['راسلنا واتساب', 'راسلنا على واتساب', 'تواصل معنا على واتساب', 'تواصل معنا واتساب', 'تواصل واتساب', 'راسلنا على تلقرام', 'راسلنا تلقرام', 'تواصل عبر تلقرام', 'تواصل معنا عبر تلقرام', 'تواصل معنا على تلقرام', 'message us on whatsapp', 'contact us on whatsapp', 'dm us on telegram', 'message me on telegram', 'text me on whatsapp'],
    title: { ar: 'يطلب نقل المحادثة إلى واتساب أو تلقرام', en: 'Asks you to move the chat to WhatsApp or Telegram' },
    why: { ar: 'المحتالون يفضلون محادثة خاصة بعيدًا عن الجهات الرسمية حتى لا يمكن تتبعهم.', en: 'Scammers prefer a private chat away from official channels so they are harder to trace.' },
  },
  {
    // "A purchase of 2,350 SAR was made, tap to cancel": scares you into tapping a link. A real receipt
    // (e.g. "purchase 45 SAR at a cafe") does not say "if this was not you" followed by a link.
    id: 'fake-alert', weight: 0.3,
    phrases: ['اذا لم تكن انت', 'اذا لم تقم بهذه', 'لم تقم بهذه العمليه', 'تم رصد عمليه', 'عمليه غير معتاده', 'عمليه مشبوهه', 'if this was not you', "if this wasn't you", 'if you did not make this', "if you didn't make this", 'unauthorized transaction', 'unauthorised transaction', 'suspicious transaction', 'suspicious login'],
    title: { ar: 'تنبيه عملية مزعومة', en: 'Fake "unknown transaction" alert' },
    why: { ar: 'يخوفك بعملية ما سويتيها عشان تضغطين الرابط وتدخلين بياناتك. افتحي تطبيق البنك بنفسك وتأكدي.', en: 'It scares you with a transaction you did not make so you tap the link and type your details. Open your bank app yourself to check.' },
  },
  {
    // "I sent you money by mistake, please send it back": the first transfer is fake or reversed later.
    id: 'wrong-transfer', weight: 0.45,
    phrases: ['حولت لك بالغلط', 'حولت لك مبلغ بالغلط', 'حولت لك مبلغ بالخطا', 'حولت لك بالخطا', 'حولت مبلغ بالغلط', 'ارجع المبلغ', 'ترجعه لي', 'رجع المبلغ', 'رجعه لي', 'sent you money by mistake', 'sent you the money by mistake', 'transferred by mistake', 'send it back to', 'please return the money', 'refund it to this account'],
    title: { ar: '«حولت لك بالغلط، رجّعه لي»', en: '"I sent you money by mistake, send it back"' },
    why: { ar: 'التحويل الأول يكون مزيفًا أو يُسترجع لاحقًا، وأنتِ اللي تخسرين المبلغ اللي رجعتيه. افحصي رصيدك من التطبيق، لا من رسالة.', en: 'The first transfer is fake or gets reversed later, and you lose the money you send back. Check your balance in your bank app, not from a message.' },
  },
  {
    // Real employers and scholarships do not charge you to be hired or paid.
    id: 'advance-fee', weight: 0.4,
    phrases: ['ادفع رسوم', 'ادفعي رسوم', 'رسوم تسجيل', 'رسوم التسجيل', 'رسوم تفعيل', 'رسوم اداريه', 'رسوم الاشتراك', 'رسوم ضمان', 'مبلغ تامين', 'pay a registration fee', 'registration fee', 'activation fee', 'processing fee', 'administration fee', 'pay a deposit', 'refundable deposit', 'security deposit to start'],
    title: { ar: 'يطلب رسومًا مقدمًا', en: 'Asks you to pay a fee first' },
    why: { ar: 'الوظيفة أو المنحة الحقيقية ما تطلب منك فلوس قبل ما تبدأين.', en: 'A real job or scholarship never asks you to pay before you start.' },
  },
  {
    id: 'new-number', weight: 0.35,
    phrases: ['هذا رقمي الجديد', 'غيرت رقمي', 'جوالي انكسر', 'جوالي ضاع', 'ماما جوالي', 'يمه جوالي', 'this is my new number', 'new number', 'lost my phone', 'hi mum', 'hi mom', 'hi dad'],
    title: { ar: '«أنا قريبك برقم جديد»', en: '"It is me on a new number"' },
    why: { ar: 'المحتال يتظاهر أنه ابنك أو قريبك ثم يطلب مالًا. اتصلي على الرقم القديم للتأكد.', en: 'The scammer pretends to be your child or relative, then asks for money. Call the old number first.' },
  },
];

/** A message that warns "do not share this code" is usually a real one-time-password message. */
export const SAFE_HINT = {
  id: 'otp-warning', weight: 0.5,
  phrases: ['لا تشارك', 'لا تشاركه', 'لا تعطه', 'do not share', "don't share", 'never share', 'we will never ask'],
  title: { ar: 'تحذير «لا تشارك الرمز»', en: '"Do not share this code" warning' },
  why: { ar: 'الرسائل الحقيقية لرمز التحقق تنبّهك ألا تشاركيه. هذا يقلل الشك.', en: 'Real one-time-code messages warn you not to share the code, which lowers suspicion.' },
};

export interface RuleHit {
  rule: Rule | typeof SAFE_HINT;
  matched: string[];
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Latin phrases must match whole words ("fine" must not match "define"); Arabic ones may carry prefixes like و/ب/ال. */
function phraseMatches(phrase: string, normalizedText: string): boolean {
  const p = normalize(phrase);
  if (/[a-z]/.test(p)) return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(p)}(?![\\p{L}\\p{N}])`, 'u').test(normalizedText);
  return normalizedText.includes(p);
}

export function matchRule(rule: Rule | typeof SAFE_HINT, normalizedText: string): RuleHit | null {
  const matched = rule.phrases.filter((p) => phraseMatches(p, normalizedText));
  return matched.length ? { rule, matched } : null;
}

export const URL_FLAG_WEIGHTS: Record<UrlFlag, number> = {
  lookalike: 0.6, 'ip-host': 0.5, userinfo: 0.5, punycode: 0.45,
  shortener: 0.3, 'odd-tld': 0.3, 'many-hyphens': 0.15, 'deep-subdomains': 0.15, 'plain-http': 0.1,
};

export const URL_FLAG_TEXT: Record<UrlFlag, { title: { ar: string; en: string }; why: { ar: string; en: string } }> = {
  lookalike: { title: { ar: 'رابط يقلّد جهة معروفة', en: 'Link imitates a known brand' }, why: { ar: 'الرابط يحتوي اسم جهة معروفة لكنه ليس موقعها الرسمي.', en: 'The link contains a known brand name but is not that brand\'s real website.' } },
  'ip-host': { title: { ar: 'رابط برقم IP', en: 'Link is a raw IP address' }, why: { ar: 'المواقع الحقيقية تستخدم أسماء نطاقات، مو أرقام.', en: 'Real services use domain names, not numbers.' } },
  userinfo: { title: { ar: 'رابط فيه علامة @ مخادعة', en: 'Link hides its real address with @' }, why: { ar: 'ما قبل علامة @ يُتجاهل، فيظهر الرابط كأنه موقع آخر.', en: 'Everything before @ is ignored, so the link looks like another site.' } },
  punycode: { title: { ar: 'رابط بحروف مموّهة', en: 'Link uses look-alike characters' }, why: { ar: 'حروف تشبه الحروف المعتادة لكنها مختلفة (xn--).', en: 'Characters that look normal but are not (xn--).' } },
  shortener: { title: { ar: 'رابط مختصر', en: 'Shortened link' }, why: { ar: 'الرابط المختصر يخفي الوجهة الحقيقية.', en: 'A short link hides where it really goes.' } },
  'odd-tld': { title: { ar: 'امتداد موقع مشبوه', en: 'Unusual website ending' }, why: { ar: 'امتدادات مثل .top و .xyz و .icu كثيرة الاستخدام في الاحتيال.', en: 'Endings like .top, .xyz and .icu are common in scams.' } },
  'many-hyphens': { title: { ar: 'رابط فيه شرطات كثيرة', en: 'Link with many hyphens' }, why: { ar: 'عناوين مثل a-b-c-d غالبًا مصطنعة.', en: 'Addresses like a-b-c-d are often made up.' } },
  'deep-subdomains': { title: { ar: 'رابط معقّد', en: 'Overly nested link' }, why: { ar: 'نطاقات فرعية كثيرة تُستخدم لإخفاء الموقع الحقيقي.', en: 'Many sub-domains are used to hide the real site.' } },
  'plain-http': { title: { ar: 'رابط بدون تشفير', en: 'Link without encryption' }, why: { ar: 'يبدأ بـ http بدل https.', en: 'Starts with http instead of https.' } },
};
