// A tiny multinomial Naive Bayes text classifier (words + word pairs), trained in the browser in a few milliseconds.
// Why Naive Bayes: it is simple to explain, works with very small data, and we can show which words pushed the score.
import { tokenize } from './normalize.ts';

export interface Example { text: string; scam: boolean }

export interface Model {
  vocab: Set<string>;
  counts: { scam: Map<string, number>; ham: Map<string, number> };
  totals: { scam: number; ham: number };
  docs: { scam: number; ham: number };
}

function features(text: string): string[] {
  const words = tokenize(text);
  const pairs: string[] = [];
  for (let i = 0; i + 1 < words.length; i++) pairs.push(words[i] + ' ' + words[i + 1]);
  return [...words, ...pairs];
}

export function train(examples: Example[]): Model {
  const m: Model = {
    vocab: new Set(), counts: { scam: new Map(), ham: new Map() },
    totals: { scam: 0, ham: 0 }, docs: { scam: 0, ham: 0 },
  };
  for (const ex of examples) {
    const cls = ex.scam ? 'scam' : 'ham';
    m.docs[cls]++;
    for (const f of features(ex.text)) {
      m.vocab.add(f);
      m.counts[cls].set(f, (m.counts[cls].get(f) ?? 0) + 1);
      m.totals[cls]++;
    }
  }
  return m;
}

const ALPHA = 1; // Laplace smoothing: unseen words never give probability zero

function logProb(m: Model, cls: 'scam' | 'ham', f: string): number {
  return Math.log(((m.counts[cls].get(f) ?? 0) + ALPHA) / (m.totals[cls] + ALPHA * (m.vocab.size + 1)));
}

export interface Prediction {
  /** probability (0..1) that the message is a scam, according to the model */
  probability: number;
  /** words and pairs that pushed the score toward "scam", strongest first */
  topScamFeatures: string[];
}

export function predict(m: Model, text: string): Prediction {
  const total = m.docs.scam + m.docs.ham;
  if (total === 0) return { probability: 0.5, topScamFeatures: [] };
  let scam = Math.log((m.docs.scam + 1) / (total + 2));
  let ham = Math.log((m.docs.ham + 1) / (total + 2));
  const pushes: { f: string; d: number }[] = [];
  for (const f of new Set(features(text))) {
    if (!m.vocab.has(f)) continue; // unknown words say nothing
    const s = logProb(m, 'scam', f);
    const h = logProb(m, 'ham', f);
    scam += s;
    ham += h;
    if (s - h > 0.8 && (m.counts.scam.get(f) ?? 0) >= 2) pushes.push({ f, d: s - h });
  }
  const probability = 1 / (1 + Math.exp(ham - scam));
  pushes.sort((a, b) => b.d - a.d);
  return { probability, topScamFeatures: pushes.slice(0, 4).map((p) => p.f) };
}
