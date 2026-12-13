// Не проверен != прошёл. Чистые функции для локальных тестов без Telegram.
export function parseMeaningReview(review) {
  const lines = String(review ?? '').trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const line = lines.at(-1) ?? '';
  if (/^Смысл:\s*прош[её]л[.!]?$/i.test(line)) return { state: 'passed', label: 'прошёл' };
  const failed = line.match(/^Смысл:\s*(не прош[её]л(?:\s*[—–:-]\s*.+)?)[.!]?$/i);
  if (failed) return { state: 'failed', label: failed[1] };
  return { state: 'unknown', label: null };
}

export function assessVideoMeasurement(average, worst, review, thresholds = { average: 18, worst: 9 }) {
  const meaning = parseMeaningReview(review);
  const numbersPassed = Number.isFinite(average) && Number.isFinite(worst) &&
    average >= thresholds.average && worst >= thresholds.worst;
  return { numbersPassed, meaningState: meaning.state, meaning: meaning.label,
    accepted: numbersPassed && meaning.state === 'passed',
    needsMeaningReview: numbersPassed && meaning.state === 'unknown' };
}
