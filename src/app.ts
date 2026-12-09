// UI: everything runs in the browser. The message is never sent anywhere.
import { analyze } from './lib/analyze.ts';
import type { Analysis, Level, Reason } from './lib/analyze.ts';
import type { Lang } from './lib/normalize.ts';
import { SAMPLES } from './data/samples.ts';

type Dict = Record<string, string>;
const T: Record<Lang, Dict> = {
  ar: {
    title: 'كاشف رسائل الاحتيال', label: 'الصق الرسالة هنا', check: 'افحص الرسالة', paste: 'لصق', clear: 'مسح',
    samples: 'أو جرّب مثالًا:', empty: 'الصق رسالة أولًا.', pasteFail: 'تعذّر اللصق تلقائيًا. اضغط مطولًا على الحقل ثم اختر لصق.',
    safe: 'لا توجد علامات احتيال واضحة', suspicious: 'رسالة مشبوهة', danger: 'غالبًا رسالة احتيال',
    safeSub: 'لكن هذا لا يضمن أنها آمنة 100%.', suspiciousSub: 'فيها علامات تستحق الحذر.', dangerSub: 'فيها عدة علامات احتيال معروفة.',
    risk: 'درجة الخطر', why: 'لماذا؟', calming: 'ما يقلل الشك', todo: 'وش تسوي الحين',
    adviceDanger: 'لا تضغط على أي رابط ولا ترسل أي رمز أو بيانات بطاقة.|احذف الرسالة، وإذا ذكرت جهة تعرفها فتواصل معها من تطبيقها الرسمي أو رقمها المعروف.|نبّه أهلك إذا وصلتهم نفس الرسالة.',
    adviceSuspicious: 'لا تفتح الرابط قبل التأكد من المرسل.|تواصل مع الجهة من تطبيقها الرسمي أو رقمها المعروف، مو من الرقم في الرسالة.',
    adviceSafe: 'مع ذلك: لا تشارك رموز التحقق مع أحد، وافتح التطبيقات الرسمية بنفسك بدل الروابط.',
    disclaimer: 'هذه أداة مساعدة وليست حكمًا نهائيًا. إذا تعرضت لاحتيال تواصل مع بنكك أو الجهات الرسمية.',
    privacy: 'الفحص يتم بالكامل على جوالك. الرسالة لا تُرسل لأي مكان ولا تُحفظ.', other: 'EN', links: 'الروابط في الرسالة',
  },
  en: {
    title: 'Scam Message Detector', label: 'Paste the message here', check: 'Check message', paste: 'Paste', clear: 'Clear',
    samples: 'Or try an example:', empty: 'Paste a message first.', pasteFail: 'Could not paste automatically. Long-press the box and choose Paste.',
    safe: 'No clear scam signs', suspicious: 'Suspicious message', danger: 'Very likely a scam',
    safeSub: 'This does not guarantee it is 100% safe.', suspiciousSub: 'It has signs worth being careful about.', dangerSub: 'It has several well-known scam signs.',
    risk: 'Risk', why: 'Why?', calming: 'What lowers suspicion', todo: 'What to do now',
    adviceDanger: 'Do not tap any link and do not send any code or card details.|Delete the message. If it names an organisation you know, contact them through their official app or a number you already have.|Warn your family if they got the same message.',
    adviceSuspicious: 'Do not open the link until you are sure who sent it.|Contact the organisation through its official app or a number you know, not the number in the message.',
    adviceSafe: 'Still: never share verification codes, and open official apps yourself instead of using links.',
    disclaimer: 'This is a helper, not a final verdict. If you were scammed, contact your bank or the authorities.',
    privacy: 'The check runs entirely on your phone. The message is never sent anywhere or saved.', other: 'عربي', links: 'Links in the message',
  },
};

let lang: Lang = 'ar';
try { if (localStorage.getItem('lang') === 'en') lang = 'en'; } catch { /* storage can be blocked */ }

const $ = <E extends HTMLElement>(id: string): E => document.getElementById(id) as E;

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text; // textContent only: the message is untrusted input
  return e;
}

function reasonItem(r: Reason, calm = false): HTMLElement {
  const li = el('li', calm ? 'calm' : undefined);
  li.append(el('strong', undefined, r.title[lang]), el('span', 'why', r.why[lang]));
  if (r.evidence.length) {
    const box = el('div');
    for (const ev of r.evidence) box.append(el('code', 'ev', ev));
    li.append(box);
  }
  return li;
}

export function render(a: Analysis, language: Lang = lang): void {
  const t = T[language];
  const out = $('result');
  out.replaceChildren();
  const level: Level = a.level;
  const v = el('div', `verdict ${level}`);
  v.append(el('h2', undefined, (level === 'danger' ? '🚨 ' : level === 'suspicious' ? '⚠️ ' : '✅ ') + t[level]), el('p', undefined, t[`${level}Sub`]!));
  const meter = el('div', 'meter');
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', '100');
  meter.setAttribute('aria-valuenow', String(a.score));
  meter.setAttribute('aria-label', t.risk!);
  const bar = el('span');
  bar.style.width = `${a.score}%`;
  meter.append(bar);
  v.append(meter, el('div', 'meter-label', `${t.risk}: \u200E${a.score}%`));
  out.append(v);

  if (a.reasons.length) {
    out.append(el('h3', undefined, t.why));
    const ul = el('ul', 'reasons');
    for (const r of a.reasons) ul.append(reasonItem(r));
    out.append(ul);
  }
  if (a.calming.length) {
    out.append(el('h3', undefined, t.calming));
    const ul = el('ul', 'reasons');
    for (const r of a.calming) ul.append(reasonItem(r, true));
    out.append(ul);
  }
  out.append(el('h3', undefined, t.todo));
  const adv = el('ul', 'advice');
  const key = level === 'danger' ? 'adviceDanger' : level === 'suspicious' ? 'adviceSuspicious' : 'adviceSafe';
  for (const line of t[key]!.split('|')) adv.append(el('li', undefined, line));
  out.append(adv, el('p', 'note', t.disclaimer!));
}

function applyLang(): void {
  const t = T[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t.title!;
  $('title').textContent = t.title!;
  $('msg-label').textContent = t.label!;
  $('check').textContent = t.check!;
  $('paste').textContent = t.paste!;
  $('clear').textContent = t.clear!;
  $('samples-label').textContent = t.samples!;
  $('privacy').textContent = t.privacy!;
  $('lang').textContent = t.other!;
  const chips = $('samples');
  chips.replaceChildren();
  for (const s of SAMPLES) {
    const b = el('button', undefined, s.label[lang]) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.sample = s.id;
    b.addEventListener('click', () => { ($('msg') as HTMLTextAreaElement).value = s.text; run(); });
    chips.append(b);
  }
}

function run(): void {
  const text = ($('msg') as HTMLTextAreaElement).value;
  if (!text.trim()) {
    const out = $('result');
    out.replaceChildren(el('p', 'note', T[lang].empty!));
    return;
  }
  render(analyze(text));
  $('result').focus({ preventScroll: false });
  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function init(): void {
  applyLang();
  $('check').addEventListener('click', run);
  $('clear').addEventListener('click', () => { ($('msg') as HTMLTextAreaElement).value = ''; $('result').replaceChildren(); $('msg').focus(); });
  $('paste').addEventListener('click', async () => {
    try {
      ($('msg') as HTMLTextAreaElement).value = await navigator.clipboard.readText();
      run();
    } catch {
      $('result').replaceChildren(el('p', 'note', T[lang].pasteFail!));
    }
  });
  $('lang').addEventListener('click', () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('lang', lang); } catch { /* ignore */ }
    applyLang();
    if (($('msg') as HTMLTextAreaElement).value.trim()) run(); else $('result').replaceChildren();
  });
  $('msg').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); });

  // Android "Share" menu: sharing a message to this app opens it with ?text=...
  const params = new URLSearchParams(location.search);
  const shared = params.get('text') ?? params.get('title');
  if (shared) { ($('msg') as HTMLTextAreaElement).value = shared; run(); }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
}

if (typeof document !== 'undefined') init();
