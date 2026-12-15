// Проверка текста, не доказательство исполнения камерой готового видео.
export const CAMERA_MOVEMENT_FAMILIES = {
  'хлёсткий перевод': /\b(whips?|whipping|snaps?|snapping|swings?|swinging)\b/i,
  'рывок к цели': /\b(rush(es)?|races?|racing|charges?|lunges?|hurls?|darts?|darting|flies|flying|shoots?|rockets? forward|push(es)? in)\b/i,
  'спуск': /\b(drops?|dropping|plunges?|dives?|diving|falls?|descends?|descending)\b/i,
  'подъём': /\b(rises?|rising|soars?|climbs?|lifts?|lifting|swoops? up|ascends?)\b/i,
  'облёт': /\b(orbits?|circles?|circling|arcs?|arcing|round the|around the|wheels?)\b/i,
  'наезд броском': /\b(rams?|crash(es)? in|slams? in|jolts?|jolting|punch(es)? in)\b/i,
  'проход сквозь': /\b(threads?|skims?|skimming|weaves?|flies through|dives through)\b/i,
  'отъезд': /\b(pulls? (back|out)|rockets? (back|backward)|retreats?|recedes?)\b/i,
  'панорама и наклон': /\b(pans?|panning|tilts?|tilting|sweeps?|sweeping)\b/i,
  'кувырок': /\b(tumbles?|tumbling|rolls?|rolling|spins?|spinning|rotates?|rotating)\b/i,
  'проезд': /\b(glides?|gliding|tracks?|tracking|travels?|travelling|traveling|moves? (left|right|forward|backward))\b/i,
};

export function cameraField(beat) {
  return String(beat?.c ?? beat?.camera ?? '').trim();
}

export function cameraMovementFamilies(value) {
  const text = String(value ?? '').trim();
  // c по умолчанию описывает камеру. Явно названный герой не должен
  // засчитываться как подлежащее камеры из-за слова flies/lunges.
  if (/^(?:the\s+)?(?:he|she|it|his|her|their|hero|hyena|goat|bear|fox|hamster|goose|mole|paw|coin|bowl|object)\b/i.test(text)) return [];
  const camera = text.match(/\b(?:camera|viewpoint)\s+([^;,]+)/i);
  if (!camera && (/^cuts? to\b/i.test(text) || /[,;]\s*(?:he|she|it|the (?:hero|hyena|goat|bear|fox|hamster|goose|mole))\b/i.test(text))) return [];
  const motion = (camera ? camera[1] : text).split(/\b(?:as|while|watching|showing)\b/i)[0];
  if (/\b(?:never|does not|is not)\b/i.test(motion)) return [];
  return Object.entries(CAMERA_MOVEMENT_FAMILIES)
    .filter(([, pattern]) => pattern.test(motion)).map(([name]) => name);
}

export function hasOpeningFlight(value) {
  return cameraMovementFamilies(value).length > 0 &&
    /\b(flies|flying|hurls?|rush(es)?|races?|charges?|dives?|diving|plunges?|drops?|rises?|soars?|rockets?|shoots?|swoops?|darts?)\b/i.test(value);
}

export function hasForbiddenSideTracking(prompt) {
  // Предметы tray/cart/belt сами по себе разрешены. Проверяется маршрут
  // камеры в c/camera/motion_rule и явно названной камеры в действии.
  const fields = [prompt.motion_rule,
    ...(prompt.timeline ?? []).map(cameraField),
    ...(prompt.timeline ?? []).flatMap(beat =>
      String(beat.a ?? beat.action ?? '').match(/\b(?:the\s+)?camera\b[^.;]*/gi) ?? []),
  ].filter(Boolean);
  return fields.some(value => {
    const text = String(value).toLowerCase();
    const clauses = text.split(/[.;]/).filter(part =>
      !/^\s*(?:no|never|without|avoid|forbidden)\b|\bcamera\s+(?:never|does not)\b/.test(part));
    return clauses.some(part =>
      /\b(?:tracks?|travels?|rides?|glides?|moves?)\s+(?:fast\s+|rapidly\s+|quickly\s+)?(?:alongside|beside|along|parallel to)\b/.test(part) ||
      /\b(?:sideways|lateral)\s+(?:tracking|track|travel|dolly)\b/.test(part) ||
      /\brides?\s+(?:on\s+)?(?:the|a)\s+(?:belt|conveyor|rail|cart|tray|trolley)\b/.test(part));
  });
}
