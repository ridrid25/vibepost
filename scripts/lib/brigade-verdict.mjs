// Ворота отправки промта: письменный вердикт критика (<имя>.critic.md).
// Требования — .claude/agents/critic.md, раздел «Вердикт — в файл»:
// - ровно один действующий «ВЕРДИКТ:», и он «годен»;
// - нет нерешённого «Провалится» (пусто или «нет»; раздел кончается на
//   заголовке «Слабо:» или «ОК:»);
// - таблица камеры «бит | c | приём | куда ведёт глаз» (или старая полная
//   таблица из 20 пунктов — для совместимости);
// - строка ДОСМОТР и строка ПЕРЕСМОТР с ответом, а не пустой заголовок;
// - нет строк «| БРАК |».
// 13.12.2026: модуль не был в git и пропал при переразвёртывании папки —
// восстановлен по critic.md.

/** @param {string} text @returns {string[]} */
export function criticVerdictErrors(text) {
  const errors = [];
  const t = String(text ?? '').replace(/\r\n/g, '\n');

  const verdicts = [...t.matchAll(/^\s*\**\s*ВЕРДИКТ\s*\**\s*:\s*\**\s*([^\n*]*)/gim)]
    .map((m) => m[1].trim().toLowerCase());
  if (!verdicts.length) errors.push('критик не дал «ВЕРДИКТ: годен»');
  else if (verdicts.some((v) => !v.startsWith('годен'))) {
    errors.push(`в вердикте критика есть не «годен»: «${verdicts.find((v) => !v.startsWith('годен'))}»`);
  }

  if (/\|\s*БРАК\s*\|/i.test(t)) errors.push('в таблице критика есть БРАК');

  // «Провалится:» — всё до следующего заголовка «Слабо:» / «ОК:» / «ДОСМОТР» /
  // «ПЕРЕСМОТР» / таблицы / markdown-заголовка.
  const fail = t.match(/^\s*\**\s*Провалится\s*\**\s*:([^\n]*)\n?([\s\S]*?)(?=^\s*\**\s*(?:Слабо|ОК|OK|ДОСМОТР|ПЕРЕСМОТР|ВЕРДИКТ)(?=[\s*:])|^\s*\||^\s*#|$(?![\s\S]))/im);
  if (fail) {
    const body = (fail[1] + '\n' + fail[2])
      .split('\n').map((s) => s.replace(/^[\s\-–—*•]+/, '').trim()).filter(Boolean);
    const unresolved = body.filter((s) => !/^(нет|—|-|ничего|пусто|0)\.?$/i.test(s)
      && !/^(исправлено|решено|снято)/i.test(s));
    if (unresolved.length) errors.push('остались замечания в «Провалится»');
  }

  const cameraTable = /\|\s*бит\s*\|\s*c\s*\|\s*при[её]м\s*\|\s*куда ведёт глаз\s*\|/i.test(t)
    || /\|\s*бит\s*\|[^\n]*при[её]м[^\n]*\|[^\n]*глаз/i.test(t);
  const oldTable = (t.match(/^\|\s*\d/gm) ?? []).length >= 20;
  if (!cameraTable && !oldTable) errors.push('нет таблицы камеры «бит | c | приём | куда ведёт глаз»');

  const dosmotr = t.match(/ДОСМОТР\s*\**\s*:\s*([^\n]*)/i);
  if (!dosmotr || dosmotr[1].replace(/[*_\s]/g, '').length < 5) errors.push('нет строки «ДОСМОТР:» с ответом');

  const peresmotr = t.match(/ПЕРЕСМОТР\s*\**\s*:\s*([^\n]*)/i);
  if (!peresmotr || peresmotr[1].replace(/[*_\s]/g, '').length < 5) errors.push('нет строки «ПЕРЕСМОТР:» с конкретной причиной');

  return errors;
}
