// EZ LIFE STYLE TRACKER — nutrition helpers (pure functions, no DOM).
// Nutrition is one calorie total per day: an activity of type 'calories' with id kcal-DATE
// and details { kcal } (see js/merge.js). The daily target is date-effective (S.targets).

export const DEFAULT_KCAL = 2200;

const n = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Calorie target that applied on `date`: the latest target entry whose effective date is on/before it.
export function kcalTargetFor(targets, date) {
  let best = null;
  for (const t of targets || []) {
    if (!(n(t.kcal) > 0) || t.effective > date) continue;
    if (!best || t.effective > best.effective || (t.effective === best.effective && String(t.updatedAt || '') > String(best.updatedAt || ''))) best = t;
  }
  return { kcal: best ? n(best.kcal) : DEFAULT_KCAL, effective: best ? best.effective : null };
}

// Eaten vs target: percent (uncapped), bar width (capped) and a never-negative message.
export function kcalProgress(eaten, target) {
  const c = Math.round(n(eaten)), t = Math.round(n(target));
  const pct = t > 0 ? Math.round(c / t * 100) : 0;
  const diff = t - c;
  const text = diff > 0 ? `${diff.toLocaleString()} kcal remaining` : diff < 0 ? `${(-diff).toLocaleString()} kcal over` : 'Target reached';
  return { pct, bar: Math.max(0, Math.min(100, pct)), text, over: diff < 0 };
}
