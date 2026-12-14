import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLang, normalize, tokenize } from '../src/lib/normalize.ts';
import { analyzeUrl, extractUrls } from '../src/lib/urls.ts';
import { matchRule, RULES } from '../src/lib/rules.ts';
import { predict, train } from '../src/lib/bayes.ts';
import { analyze } from '../src/lib/analyze.ts';
import { SAMPLES } from '../src/data/samples.ts';
import { TRAINING } from '../src/data/training.ts';
import { HOLDOUT } from './holdout.ts';

test('normalize: Arabic variants and digits become one simple form', () => {
  assert.equal(normalize('إِيقَاف حِسَابِكَ'), 'ايقاف حسابك');
  assert.equal(normalize('ٱلرَّمز ٤٨٢٩١٣'), 'الرمز 482913');
  assert.equal(normalize('مدرسـة  أحمد'), 'مدرسه احمد');
  assert.equal(normalize('  Hello   WORLD '), 'hello world');
});

test('detectLang picks the dominant script', () => {
  assert.equal(detectLang('مرحبا بك'), 'ar');
  assert.equal(detectLang('Your code is 1234'), 'en');
});

test('tokenize replaces links and long numbers with placeholders', () => {
  const t = tokenize('Pay at http://x-bank.top/a now, code 482913');
  assert.ok(t.includes('urltoken'));
  assert.ok(t.includes('numtoken'));
  assert.ok(!t.some((w) => w.includes('482913')));
});

test('extractUrls finds scheme links, bare domains and short links, and ignores plain words', () => {
  const urls = extractUrls('Visit https://a.example.com/x?y=1, or bit.ly/abc and secure-login.top. Nothing e.g. here');
  assert.deepEqual(urls, ['https://a.example.com/x?y=1', 'bit.ly/abc', 'secure-login.top']);
  assert.deepEqual(extractUrls('مرحبا كيف حالك'), []);
});

test('analyzeUrl flags classic tricks', () => {
  assert.ok(analyzeUrl('bit.ly/3x').flags.includes('shortener'));
  assert.ok(analyzeUrl('http://192.168.1.5/login').flags.includes('ip-host'));
  assert.ok(analyzeUrl('https://xn--pple-43d.com').flags.includes('punycode'));
  assert.ok(analyzeUrl('https://absher.sa@evil.top/x').flags.includes('userinfo'));
  assert.ok(analyzeUrl('https://evil.top').flags.includes('odd-tld'));
  assert.ok(analyzeUrl('http://a.example.com').flags.includes('plain-http'));
});

test('analyzeUrl: brand lookalike is flagged, the real domain is not', () => {
  const fake = analyzeUrl('https://absher-verify.top/login');
  assert.ok(fake.flags.includes('lookalike'));
  assert.equal(fake.brand, 'absher');
  assert.ok(!analyzeUrl('https://www.absher.sa/portal').flags.includes('lookalike'));
  assert.ok(!analyzeUrl('https://my.alrajhibank.com.sa').flags.includes('lookalike'));
  assert.ok(analyzeUrl('https://alrajhibank.com.sa.evil.top').flags.includes('lookalike'));
});

test('rules: Latin phrases match whole words only', () => {
  const urgency = RULES.find((r) => r.id === 'impersonation')!;
  assert.equal(matchRule(urgency, normalize('Please define the term')), null); // "fine" inside "define"
  assert.ok(matchRule(urgency, normalize('You have an unpaid fine')));
  const arabic = RULES.find((r) => r.id === 'account-threat')!;
  assert.ok(matchRule(arabic, normalize('سيتم إيقاف حسابك اليوم')));
});

test('naive bayes: learns from a toy set and unknown words say nothing', () => {
  const m = train([
    { text: 'win prize now', scam: true }, { text: 'win money prize', scam: true },
    { text: 'lunch at noon', scam: false }, { text: 'see you at lunch', scam: false },
  ]);
  assert.ok(predict(m, 'win a prize').probability > 0.7);
  assert.ok(predict(m, 'lunch tomorrow').probability < 0.3);
  assert.equal(predict(m, 'zzzz qqqq').probability, 0.5);
  assert.equal(predict(train([]), 'anything').probability, 0.5);
});

test('analyze: bank phishing message is "danger" with the main reasons', () => {
  const a = analyze(SAMPLES.find((s) => s.id === 'bank')!.text);
  assert.equal(a.level, 'danger');
  const ids = a.reasons.map((r) => r.id);
  for (const id of ['account-threat', 'urgency', 'link-lookalike', 'link-odd-tld']) assert.ok(ids.includes(id), id);
  assert.equal(a.lang, 'ar');
  assert.ok(a.score >= 60 && a.score <= 100);
  assert.equal(a.links.length, 1);
});

test('analyze: a real one-time-code message and a friendly chat stay safe', () => {
  assert.equal(analyze(SAMPLES.find((s) => s.id === 'otp')!.text).level, 'safe');
  assert.equal(analyze(SAMPLES.find((s) => s.id === 'friend')!.text).level, 'safe');
  const otp = analyze('رمز التحقق 123456 لا تشاركه مع أحد');
  assert.equal(otp.calming.length, 1);
});

test('analyze: a link alone is only a small signal', () => {
  const a = analyze('Docs for the course are here: https://www.example.com/notes');
  assert.equal(a.level, 'safe');
  assert.ok(a.reasons.some((r) => r.id === 'has-link'));
});

test('analyze: reasons are sorted by weight and always explain themselves in both languages', () => {
  const a = analyze('URGENT: your account will be suspended. Verify your account at http://paypal-help.top');
  for (let i = 1; i < a.reasons.length; i++) assert.ok(a.reasons[i - 1]!.weight >= a.reasons[i]!.weight);
  for (const r of a.reasons) {
    assert.ok(r.title.ar && r.title.en && r.why.ar && r.why.en, r.id);
    assert.ok(r.evidence.length > 0, r.id);
  }
  assert.equal(a.level, 'danger');
});

test('analyze: empty and whitespace text is safe with score 0', () => {
  for (const t of ['', '   \n ']) {
    const a = analyze(t);
    assert.equal(a.level, 'safe');
    assert.equal(a.score, 0);
  }
});

test('analyze: score never exceeds 100 and is stable for repeated input', () => {
  const t = 'عاجل فورا مبروك فزت اضغط هنا ارسل رمز سيتم ايقاف حسابك bit.ly/x http://1.2.3.4';
  const a = analyze(t);
  assert.ok(a.score <= 100);
  assert.deepEqual(analyze(t), a);
});

test('training data is balanced enough and has both languages', () => {
  const scam = TRAINING.filter((e) => e.scam).length;
  assert.ok(scam > 30 && TRAINING.length - scam > 30);
  assert.ok(TRAINING.some((e) => detectLang(e.text) === 'en') && TRAINING.some((e) => detectLang(e.text) === 'ar'));
});

test('held-out messages (not in training): at least 90% classified correctly and no scam missed', () => {
  const texts = new Set(TRAINING.map((e) => normalize(e.text)));
  assert.ok(HOLDOUT.every((e) => !texts.has(normalize(e.text))), 'held-out set must not leak into training');
  let correct = 0;
  let missed = 0;
  for (const e of HOLDOUT) {
    const flagged = analyze(e.text).level !== 'safe';
    if (flagged === e.scam) correct++;
    if (e.scam && !flagged) missed++;
  }
  assert.ok(correct / HOLDOUT.length >= 0.9, `accuracy ${correct}/${HOLDOUT.length}`);
  assert.equal(missed, 0);
});

test('official links: a meeting link stays safe and a courier link on the real domain is no longer danger', () => {
  const meet = analyze('مرحبا، اجتماع الفريق غدا الساعة 10 صباحا، اضغط على الرابط للانضمام https://meet.google.com/abc-defg-hij');
  assert.equal(meet.level, 'safe');
  assert.ok(!meet.reasons.some((r) => r.id === 'has-link'));
  const parcel = analyze('Hi, your parcel from Amazon has been delivered. Track at https://amazon.sa/track');
  // "parcel" alone is a weak hint (score 30, exactly the "suspicious" threshold); before this change it was "danger" (63).
  assert.notEqual(parcel.level, 'danger');
  assert.ok(parcel.score <= 30);
});

test('a plain "package delivered" notice is safe, but fees, failed deliveries and fake links still raise the risk', () => {
  const delivered = analyze('تم تسليم طردك من أمازون بنجاح. تتبع الشحنة https://amazon.sa/track/123');
  assert.equal(delivered.level, 'safe');
  assert.ok(delivered.reasons.some((r) => r.id === 'parcel-mention'));
  const fee = analyze('Your parcel could not be delivered. Pay the delivery fee at https://amazon-delivery.top/pay');
  assert.equal(fee.level, 'danger');
  const fakeLink = analyze('Your package is waiting, confirm at http://192.168.4.7/track');
  assert.notEqual(fakeLink.level, 'safe');
});

test('official links: the domain is checked exactly, so look-alikes and tricks are still flagged', () => {
  assert.equal(analyzeUrl('https://meet.google.com/x').official, true);
  assert.equal(analyzeUrl('https://amazon.sa.evil.top/track').official, false);
  assert.equal(analyzeUrl('https://amazon-delivery.top/track').official, false);
  assert.equal(analyzeUrl('https://meet.google.com@evil.top/x').official, false);
  assert.equal(analyzeUrl('http://zoom.us/j/1').official, false); // plain http is still a warning flag
});

test('official links do not hide a scam: threats and secret requests next to an official link still raise the risk', () => {
  const a = analyze('URGENT: your account will be suspended. Send the code now. Details: https://absher.sa/help');
  assert.equal(a.level, 'danger');
});

test('a normal card-purchase notice is safe, while a fake "card suspended, update details" message is still dangerous', () => {
  // Before: the model saw the word "بطاقتك" (your card), which only appeared in scam examples, and gave 40 = "suspicious".
  const purchase = analyze('تم خصم 150 ريال من بطاقتك مدى المنتهية بـ 1234 لدى جرير');
  assert.equal(purchase.level, 'safe');
  const purchaseEn = analyze('A purchase of SAR 90 was made with your card ending 5566. Available balance SAR 800');
  assert.equal(purchaseEn.level, 'safe');
  const fake = analyze('تم تعليق بطاقتك. حدّث بياناتك الآن عبر الرابط http://bank-update.top/card');
  assert.equal(fake.level, 'danger');
});

test('"send me the code that reached you by mistake" and guaranteed-profit investment pitches are danger; normal code and bank notices stay safe', () => {
  const codeTrick = analyze('ارسل لي الرمز اللي وصلك بالغلط ضروري');
  assert.equal(codeTrick.level, 'danger');
  const invest = analyze('عزيزي المستثمر، ربح مضمون 300% خلال اسبوع عبر منصة التداول، حول 1000 ريال لتبدأ');
  assert.equal(invest.level, 'danger');
  const en = analyze('Hi, I sent you a code by mistake, please send me the code quickly');
  assert.notEqual(en.level, 'safe');
  assert.equal(analyze('رمز التحقق الخاص بك هو 482913. لا تشاركه مع أحد').level, 'safe');
  assert.equal(analyze('هلا، وش رايك نتقابل بعد الصلاة في المجمع؟').level, 'safe');
});

test('a "no experience, weekly pay, message us on WhatsApp" job pitch is danger; a plain WhatsApp contact notice stays safe', () => {
  const job = analyze('الأخ الكريم تم اختيارك لوظيفة عن بعد براتب 8000 ريال اسبوعيا بدون خبرة، راسلنا واتساب');
  assert.equal(job.level, 'danger');
  assert.ok(job.reasons.some((r) => r.id === 'off-platform'));
  const jobEn = analyze('Remote job, no experience needed, earn weekly. Message us on WhatsApp to start today');
  assert.notEqual(jobEn.level, 'safe');
  // Controls: a business saying how to reach it, and a normal pay mention, must not become warnings.
  assert.equal(analyze('مرحبا، لأي استفسار عن موعدك تواصل معنا على واتساب خلال ساعات الدوام').level, 'safe');
  assert.equal(analyze('Our clinic is open 9-5. Contact us on WhatsApp to change your appointment.').level, 'safe');
});

test('fake WhatsApp support, tax-refund card pitch and paid-task job pitch reach danger; real bank and clinic notices stay safe', () => {
  const support = analyze('مرحبا، انا من فريق دعم واتساب. حسابك سيتم حظره، ارسل لنا رمز التحقق المكون من 6 ارقام');
  assert.equal(support.level, 'danger');
  const refund = analyze('تم استلام طلب استرداد مبلغ 1,250 ريال من مصلحة الزكاة والضريبة. لإكمال الاسترداد ادخل بيانات بطاقتك: zatca-refund.icu');
  assert.equal(refund.level, 'danger');
  const tasks = analyze('هل تبحث عن عمل؟ نوفر وظائف لتقييم المنتجات بالمنزل 300 ريال لكل مهمة. تواصل معنا عبر تلقرام');
  assert.notEqual(tasks.level, 'safe');
  // Controls: ordinary notices must stay safe.
  assert.equal(analyze('تم خصم 45.00 ريال من بطاقتك مدى المنتهية 1234 لدى كافيه. رصيدك 1200 ريال').level, 'safe');
  assert.equal(analyze('مرحبا، لتغيير موعدك تواصل معنا عبر واتساب خلال ساعات الدوام').level, 'safe');
  assert.equal(analyze('رمز التحقق الخاص بك هو 482913. لا تشاركه مع أحد').level, 'safe');
});

test('fake transaction alert, "sent by mistake" transfer and upfront-fee job reach danger; honest look-alikes stay safe', () => {
  const alert = analyze('عزيزي العميل، تم رصد عملية شراء بمبلغ 2,350 ريال من حسابك. إذا لم تكن أنت اضغط للإلغاء الفوري http://bit.ly/x9Kq');
  assert.equal(alert.level, 'danger');
  assert.ok(alert.reasons.some((r) => r.id === 'fake-alert'));
  const wrong = analyze('السلام عليكم، حولت لك مبلغ بالغلط ٥٠٠٠ ريال، ممكن ترجعه لي على هذا الحساب SA03 8000 0000 6080 1016 7519');
  assert.equal(wrong.level, 'danger');
  assert.ok(wrong.reasons.some((r) => r.id === 'wrong-transfer'));
  const fee = analyze('مطلوب موظفين استقبال طلبات من المنزل، راتب 9000 ريال، تواصل واتساب 0500000000 وادفع 200 ريال رسوم تسجيل');
  assert.equal(fee.level, 'danger');
  assert.ok(fee.reasons.some((r) => r.id === 'advance-fee'));
  assert.ok(analyze('Congratulations on the job offer! Pay a registration fee of 200 SAR first to start: wa.me/966500000000').level !== 'safe');
  // Controls: ordinary receipts and notices stay safe.
  assert.equal(analyze('تم شراء بمبلغ 45.00 ريال من STARBUCKS بطاقة مدى المنتهية 1234').level, 'safe');
  assert.equal(analyze('Your STC verification code is 482913. Do not share it with anyone.').level, 'safe');
  assert.equal(analyze('Your Aramex shipment 4412345 is out for delivery today. Track at aramex.com/track').level, 'safe');
});
