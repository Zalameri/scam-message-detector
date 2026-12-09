// Puts everything together: rules + link checks + the classifier -> a risk level with reasons.
import { detectLang, normalize } from './normalize.ts';
import type { Lang } from './normalize.ts';
import { RULES, SAFE_HINT, URL_FLAG_TEXT, URL_FLAG_WEIGHTS, matchRule } from './rules.ts';
import { analyzeUrls } from './urls.ts';
import { predict, train } from './bayes.ts';
import type { Model } from './bayes.ts';
import { TRAINING } from '../data/training.ts';

export type Level = 'safe' | 'suspicious' | 'danger';

export interface Reason {
  id: string;
  kind: 'rule' | 'link' | 'model';
  title: { ar: string; en: string };
  why: { ar: string; en: string };
  weight: number;
  /** what was found in the message (phrases, or the link) */
  evidence: string[];
}

export interface Analysis {
  level: Level;
  /** 0..100, shown to the user as "risk" */
  score: number;
  lang: Lang;
  reasons: Reason[];
  /** reasons that lower suspicion, e.g. "do not share this code" */
  calming: Reason[];
  modelProbability: number;
  links: string[];
}

export const THRESHOLDS = { suspicious: 0.3, danger: 0.6 } as const;

let defaultModel: Model | undefined;
export function getModel(): Model {
  return (defaultModel ??= train(TRAINING));
}

/** Probabilities are combined as "noisy OR": every extra sign raises the risk, none can push it past 100%. */
function combine(weights: number[]): number {
  return 1 - weights.reduce((rest, w) => rest * (1 - w), 1);
}

export function analyze(text: string, model: Model = getModel()): Analysis {
  const lang = detectLang(text);
  const norm = normalize(text);
  const reasons: Reason[] = [];

  for (const rule of RULES) {
    const hit = matchRule(rule, norm);
    if (hit) reasons.push({ id: rule.id, kind: 'rule', title: rule.title, why: rule.why, weight: rule.weight, evidence: hit.matched.slice(0, 3) });
  }

  const urls = analyzeUrls(text);
  for (const u of urls) {
    for (const flag of u.flags) {
      const t = URL_FLAG_TEXT[flag];
      reasons.push({ id: `link-${flag}`, kind: 'link', title: t.title, why: t.why, weight: URL_FLAG_WEIGHTS[flag], evidence: [u.raw] });
    }
  }
  // A link on its own is only a small signal; it matters when combined with pressure or threats.
  // Links that all point to an official domain (e.g. amazon.sa) are not a warning sign by themselves.
  const allOfficial = urls.length > 0 && urls.every((u) => u.official);
  if (urls.length > 0 && !allOfficial && !reasons.some((r) => r.kind === 'link')) {
    reasons.push({
      id: 'has-link', kind: 'link', weight: 0.1, evidence: urls.map((u) => u.raw).slice(0, 2),
      title: { ar: 'الرسالة فيها رابط', en: 'Message contains a link' },
      why: { ar: 'لا تفتحي الرابط قبل ما تتأكدي من المرسل.', en: 'Do not open the link before you are sure who sent it.' },
    });
  }

  // The classifier learned that "a link" is typical for scams; do not let that count against an official link.
  let modelText = text;
  if (allOfficial) for (const u of urls) modelText = modelText.split(u.raw).join(' ');
  const model_ = predict(model, modelText);
  const nbWeight = Math.max(0, Math.min(0.5, model_.probability - 0.5));
  if (nbWeight > 0.1 && model_.topScamFeatures.length > 0) {
    reasons.push({
      id: 'model', kind: 'model', weight: nbWeight, evidence: model_.topScamFeatures,
      title: { ar: 'أسلوب الرسالة يشبه رسائل احتيال معروفة', en: 'Wording is similar to known scam messages' },
      why: { ar: 'النموذج الصغير على جوالك تعلّم من أمثلة، وهذه الكلمات رفعت الشك.', en: 'The small model on your phone learned from examples; these words raised the suspicion.' },
    });
  }

  const calming: Reason[] = [];
  const safe = matchRule(SAFE_HINT, norm);
  if (safe) calming.push({ id: SAFE_HINT.id, kind: 'rule', title: SAFE_HINT.title, why: SAFE_HINT.why, weight: SAFE_HINT.weight, evidence: safe.matched.slice(0, 2) });

  let risk = combine(reasons.map((r) => r.weight));
  for (const c of calming) risk *= 1 - c.weight;
  reasons.sort((a, b) => b.weight - a.weight);

  const level: Level = risk >= THRESHOLDS.danger ? 'danger' : risk >= THRESHOLDS.suspicious ? 'suspicious' : 'safe';
  return {
    level, score: Math.round(risk * 100), lang, reasons, calming,
    modelProbability: model_.probability, links: urls.map((u) => u.raw),
  };
}
