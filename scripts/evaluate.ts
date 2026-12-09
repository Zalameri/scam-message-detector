// Honest evaluation: train on TRAINING, then score the held-out messages in tests/holdout.ts.
// Run: npm run eval
import { analyze } from '../src/lib/analyze.ts';
import { predict, train } from '../src/lib/bayes.ts';
import { TRAINING } from '../src/data/training.ts';
import { HOLDOUT } from '../tests/holdout.ts';

const model = train(TRAINING);
let nb = 0;
let full = 0;
let tp = 0, fp = 0, fn = 0, tn = 0;
for (const ex of HOLDOUT) {
  if ((predict(model, ex.text).probability >= 0.5) === ex.scam) nb++;
  const flagged = analyze(ex.text, model).level !== 'safe';
  if (flagged === ex.scam) full++;
  if (flagged && ex.scam) tp++; else if (flagged) fp++; else if (ex.scam) fn++; else tn++;
}
const pct = (n: number) => `${n}/${HOLDOUT.length} (${Math.round((100 * n) / HOLDOUT.length)}%)`;
console.log(`training examples: ${TRAINING.length}, held-out messages: ${HOLDOUT.length}`);
console.log(`Naive Bayes alone:        ${pct(nb)} correct`);
console.log(`Rules + links + model:    ${pct(full)} correct (suspicious or danger counts as flagged)`);
console.log(`scams caught: ${tp}, scams missed: ${fn}, normal messages wrongly flagged: ${fp}, normal messages passed: ${tn}`);
