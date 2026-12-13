// Распознавание движения камеры для счётчика (промт-проверка.mjs).
// 13.12.2026: модуль не был в git и пропал при переразвёртывании папки —
// восстановлен по коду, который был в промт-проверка.mjs до выноса (0d8e718),
// и по словарю оператора (FPV, orbit, dolly-in, barrel roll, whip pan).

/** Поле камеры бита: c, иначе camera. */
export function cameraField(beat) {
  return String(beat?.c ?? beat?.camera ?? '');
}

/** Виды движения: одно и то же движение пять раз не считается за пять разных. */
export const CAMERA_MOVEMENT_FAMILIES = {
  'хлёсткий перевод': /\b(whip(s|ped|ping)?|whip[- ]pans?|snap(s|ped|ping)?|swing(s|ing)?|swung|cuts? to)\b/i,
  'рывок к цели': /\b(rush(es|ing)?|races?|racing|charg(es?|ing)|lung(es?|ing)|hurls?|hurling|darts?|darting|flies|flying|fly|shoots?|shooting|rockets?|rocketing|zooms? (in|to|at))\b/i,
  'спуск': /\b(drops?|dropping|plunges?|plunging|dives?|diving|falls?|falling|swoops? down)\b/i,
  'подъём': /\b(rises?|rising|soars?|soaring|climbs?|climbing|lifts?|lifting|swoops? up|cranes? up|pulls? up)\b/i,
  'облёт': /\b(orbits?|orbiting|circles?|circling|arcs?|arcing|wheels?|wheeling|round the|around the|360)\b/i,
  'наезд броском': /\b(rams?|ramming|crash(es|ing)? (in|into)|crash[- ]zoom|slams? (in|into)|jolts?|jolting|jerks?|jerking|punch(es|ing)? in|dolly[- ]in|pushes in|push[- ]in)\b/i,
  'проход сквозь': /\b(through the|threads?|threading|skims?|skimming|weaves?|weaving|fpv)\b/i,
  'кувырок': /\b(barrel[- ]rolls?|tumbl(es?|ing)|rolls?|rolling|spins?|spinning|rotat(es?|ing)|flips?|flipping|upside down|somersaults?)\b/i,
  'отлёт': /\b(pulls? (back|out)|pulling (back|out)|retreats?|snaps? back|backwards|recoils?)\b/i,
  'скольжение': /\b(glides?|gliding|sweeps?|sweeping|skids?|skidding|slides?|sliding|tilts?|tilting|pans?|panning|tracks?|tracking|travel(s|ing|ling)|follows?|following)\b/i,
};

/** Все виды движения, найденные в тексте поля камеры. */
export function cameraMovementFamilies(text) {
  const t = String(text ?? '');
  // «no static hold», «no freeze frame» — не движение; вычёркиваем отрицания.
  const clean = t.replace(/\bno (static hold|freeze frame|zoom)\b/gi, ' ');
  return Object.entries(CAMERA_MOVEMENT_FAMILIES)
    .filter(([, re]) => re.test(clean))
    .map(([name]) => name);
}

/** Первый бит: резкий полёт камеры к конфликту уже с кадра 0.00. */
export function hasOpeningFlight(text) {
  const fams = cameraMovementFamilies(text);
  const fast = ['рывок к цели', 'спуск', 'наезд броском', 'проход сквозь', 'кувырок', 'хлёсткий перевод', 'облёт', 'подъём'];
  return fams.some((f) => fast.includes(f));
}

/**
 * Запрет заказчицы 22.09.2026 (правило 59): схема «боковой проезд вдоль героя».
 * Ищем путь камеры, а не реквизит: поднос, тележка и лента сами по себе не запрещены.
 */
export function hasForbiddenSideTracking(prompt) {
  const parts = [
    prompt?.motion_rule,
    ...(Array.isArray(prompt?.timeline) ? prompt.timeline.map((b) => `${cameraField(b)} ${b?.a ?? ''}`) : []),
  ].filter(Boolean).join(' ').toLowerCase();
  return [
    /camera (travels?|tracks?|rides?|glides?|moves?) (alongside|beside|parallel)/,
    /(tracks?|travels?|trucks?) (alongside|beside|parallel to) (him|her|it|the)/,
    /camera rides? (the|a|on the|on a) (belt|rail|cart|tray|trolley|conveyor)/,
    /\b(lateral|side)[- ](tracking|dolly|truck)\b/,
    /\btrucks? (left|right)\b/,
  ].some((re) => re.test(parts));
}
