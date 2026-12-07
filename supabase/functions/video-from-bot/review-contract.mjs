export const FAST_REVIEW_SCHEMA = {
  type: "OBJECT",
  properties: {
    review: {
      type: "STRING",
      description:
        "разбор ролика для владелицы, 2-4 коротких пункта через перенос строки, " +
        "по-русски: что в кадре, есть ли речь и понятна ли она, что смущает. " +
        "ПОСЛЕДНЕЙ строкой ровно «Смысл: прошёл» или «Смысл: не прошёл — " +
        "<главная причина одной фразой>»",
    },
    ok: {
      type: "BOOLEAN",
      description: "годится ли ролик в канал без переделки",
    },
    speech: {
      type: "STRING",
      description: "реплика героя дословно, как слышно, со знаками препинания",
    },
    tag: {
      type: "STRING",
      description:
        "одно-два слова по-русски: кто в кадре. Например «скорпион», " +
        "«скат», «жираф у ящика». Не предложение, без точки",
    },
    hooks: {
      type: "ARRAY",
      description:
        "ровно пять вариантов ЗАГОЛОВКА в кадр: по-русски, 2-5 слов, " +
        "без точки в конце. Это надпись сверху первые три секунды, она должна " +
        "цеплять и работать вместе с репликой героя, а не пересказывать её. " +
        "Разные по приёму: реплика героя, цифра, вопрос, обещание, угроза. " +
        "Заголовок — КОНФЛИКТ, а не тема: «Начальник съел мою премию», а не " +
        "«Гиена и зарплата». Ситуация зрителя от первого лица, без клички зверя",
      items: { type: "STRING" },
    },
  },
  required: ["review", "ok", "speech", "tag", "hooks"],
};

// ── Разбор готового ролика против промта (заказчица 07.12.2026: «Начни
// делать доделки завода» по разбору предложений Кодекса) ──────────────────
// Быстрый разбор пропускал слабые ролики: мышь с мышеловкой «прошла», хотя
// развязка видна с первого кадра, реплика повторяла картинку, а финал не
// менял начало. Теперь Gemini сравнивает ролик с полным промтом и обязан
// назвать доказательства досмотра и пересмотра. «Годен» решает код, а не
// модель: нет доказательства — ролик не прошёл.
export const RENDER_REVIEW_SCHEMA = {
  type: "OBJECT",
  properties: {
    matched_prompt_version: { type: "STRING", description: "метка версии промта, по которой снят ролик; пусто, если промта нет" },
    first_frame_question: { type: "STRING", description: "что зритель ещё НЕ знает после первого кадра и хочет узнать; пусто, если развязка ясна сразу" },
    payoff_reveal_second: { type: "NUMBER", description: "секунда, на которой полностью раскрывается развязка шутки" },
    story_changes: {
      type: "ARRAY",
      description: "моменты, когда ситуация НЕОБРАТИМО меняется (новое положение героя, цель, препятствие, последствие). Движение камеры, склейка, зум и мимика — НЕ изменение",
      items: { type: "OBJECT", properties: { t: { type: "NUMBER" }, what: { type: "STRING" } }, required: ["t", "what"] },
    },
    punch_adds_new_information: { type: "STRING", enum: ["YES", "NO"], description: "добавляет ли реплика то, чего не видно в кадре" },
    rewatch_detail: { type: "STRING", description: "новая конкретная деталь, которую зритель замечает в финале; пусто, если её нет" },
    why_rewatch: { type: "STRING", description: "как эта деталь меняет смысл начала и что зритель проверит при повторе; «есть петля» — не ответ" },
    sound_off_clear: { type: "STRING", enum: ["YES", "NO"], description: "понятна ли шутка без звука" },
    static_or_repeated_segments: { type: "ARRAY", items: { type: "STRING" }, description: "отрезки «с–с», где нет новой информации" },
    prompt_done: { type: "ARRAY", items: { type: "STRING" }, description: "что из промта сыграно" },
    prompt_missed: { type: "ARRAY", items: { type: "STRING" }, description: "что из промта генератор пропустил или исказил" },
    critical_issue: { type: "STRING", description: "одна главная проблема ролика по-русски" },
    revision_instruction: { type: "STRING", description: "конкретное задание бригаде на переделку, по-русски, 1-3 фразы" },
    review_confidence: { type: "STRING", enum: ["LOW", "MEDIUM", "HIGH"] },
    render_verdict: { type: "STRING", enum: ["APPROVE", "REVISE"] },
  },
  required: ["first_frame_question", "payoff_reveal_second", "story_changes",
    "punch_adds_new_information", "rewatch_detail", "why_rewatch", "sound_off_clear",
    "static_or_repeated_segments", "prompt_done", "prompt_missed", "critical_issue",
    "revision_instruction", "review_confidence", "render_verdict"],
};

/**
 * productionPrompts — последние отправленные версии [{version, prompt}].
 * 07.12.2026: одна версия из карточки идеи часто устаревшая (бобр снят по v6,
 * а сверяли с v4). Поэтому модель сначала находит, по какой версии снят дубль.
 */
export function buildRenderReviewPrompt({ targetPlatformLabel, productionPrompt, productionPrompts, ideaContext }) {
  const версии = (Array.isArray(productionPrompts) ? productionPrompts : [])
    .filter((в) => в && typeof в.prompt === "string" && в.prompt.length > 0);
  if (!версии.length && productionPrompt) версии.push({ version: "карточка", prompt: productionPrompt });
  const блокПромта = версии.length > 1
    ? `Ниже ${версии.length} версий промта этой идеи. Ролик снят по ОДНОЙ из них. ` +
      `Сначала по героям, одежде, месту, реквизиту и действию определи, по какой ` +
      `(впиши её метку в matched_prompt_version), и сравнивай ролик только с ней. ` +
      `Детали других версий — не ошибка ролика.\n` +
      версии.map((в) => `=== ВЕРСИЯ ${в.version} ===\n${в.prompt}`).join("\n") + "\n"
    : версии.length === 1
      ? `ПРОМТ, по которому ролик снимали (сравни с ним; метку «${версии[0].version}» впиши в matched_prompt_version):\n${версии[0].prompt}\n`
      : `Промта нет, только задумка: ${ideaContext || "неизвестна"}\n`;
  return `Площадка: ${targetPlatformLabel}. Ролик 10 секунд, говорящий зверь, ` +
    `сухой взрослый чёрный юмор про деньги и работу.\n` +
    блокПромта +
    `\nСмотри ролик по секундам. Вопрос не «понятен ли смысл», а «хочется ли ` +
    `досмотреть и пересмотреть». Движение камеры, склейки, зум и мимика — не ` +
    `развитие сюжета: развитие — это новое положение героя, новая цель, новое ` +
    `препятствие или последствие. Если развязка видна уже в первом кадре, а ` +
    `реплика повторяет показанное — это REVISE. APPROVE только с конкретными ` +
    `доказательствами: вопрос первого кадра, поздняя развязка, новая деталь в ` +
    `финале и то, как она меняет начало. Сравни ролик с промтом: что сыграно, ` +
    `что генератор пропустил или исказил. Пиши по-русски.`;
}

/** Код, а не модель, решает «годен»: без доказательств — REVISE. */
export function gateRenderReview(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const есть = (v) => typeof v === "string" && v.trim().length >= 10;
  const причины = [];
  if (!есть(r.first_frame_question)) причины.push("после первого кадра зрителю нечего узнавать");
  if (!(Number(r.payoff_reveal_second) >= 3)) причины.push("развязка раскрыта в первые секунды");
  if (!Array.isArray(r.story_changes) || r.story_changes.length < 2) причины.push("ситуация почти не меняется");
  if (r.punch_adds_new_information !== "YES") причины.push("реплика не добавляет нового к картинке");
  if (!есть(r.rewatch_detail) || !есть(r.why_rewatch)) причины.push("нет детали, ради которой пересматривают");
  if (r.sound_off_clear !== "YES") причины.push("без звука шутка не понятна");
  if (r.review_confidence === "LOW") причины.push("проверка неуверенная");
  const verdict = r.render_verdict === "APPROVE" && причины.length === 0 ? "APPROVE" : "REVISE";
  // Одна строка: приёмник читает «Смысл: не прошёл — …» только из последней строки.
  const critical = String(r.critical_issue ?? "").replace(/\s+/g, " ").replace(/[.!]+$/, "").trim() ||
    причины[0] || "ролик не доказал, что его досмотрят";
  return { ...r, render_verdict: verdict, gate_reasons: причины, critical_issue: critical };
}

/** Итоговый текст разбора: строка «Смысл» — по итогу второго разбора. */
export function composeReviewText(fastReview, render) {
  const строки = String(fastReview ?? "").trim().split(/\r?\n/)
    .filter((с) => !/^\s*Смысл:/i.test(с));
  if (!render || render.render_verdict === "NOT_VERIFIED") {
    строки.push("Проверка досмотра не завершилась — смысл не проверен.");
    return строки.join("\n");
  }
  if (render.first_frame_question) строки.push(`Вопрос первого кадра: ${render.first_frame_question}`);
  if (render.rewatch_detail) строки.push(`Деталь для пересмотра: ${render.rewatch_detail}`);
  const быстрыйПрошёл = /Смысл:\s*прош[её]л/i.test(String(fastReview ?? ""));
  строки.push(render.render_verdict === "APPROVE" && быстрыйПрошёл
    ? "Смысл: прошёл"
    : `Смысл: не прошёл — ${render.render_verdict === "APPROVE"
      ? String(fastReview ?? "").match(/Смысл:\s*не прош[её]л\s*[—–:-]\s*(.+)/i)?.[1]?.trim() || render.critical_issue
      : render.critical_issue}`);
  return строки.join("\n");
}

export const CAUSAL_REVIEW_SCHEMA = {
  type: "OBJECT",
  properties: {
    causal_pattern_preserved: {
      type: "STRING",
      enum: ["YES", "NO", "UNCERTAIN"],
      description:
        "whether the supplied abstract causal pattern is visibly preserved",
    },
  },
  required: ["causal_pattern_preserved"],
};

export function hasCausalPattern(value) {
  return Boolean(
    value && typeof value === "object" && !Array.isArray(value) &&
      Object.keys(value).length,
  );
}

export function buildFastReviewPrompt({ targetPlatformLabel, ideaContext }) {
  return `Целевая площадка: ${targetPlatformLabel}. Это ролик о личных финансах. ` +
    `Серия: знакомый зверь в бытовой ситуации про деньги — касса, банк, ` +
    `ипотека, работа; сухой взрослый чёрный юмор, без милоты. Ролик 10–14 ` +
    `секунд, вертикальный: иногда спереди стоят 3–4 секунды неожиданного начала, ` +
    `снятого отдельно, — это не брак, за длину и смену места не ругай.\n${ideaContext}\n\n` +
    `Посмотри ролик и дай короткий честный разбор: что в кадре, звучит ли ` +
    `речь и разборчива ли она, вертикальный ли кадр, попал ли в задумку, ` +
    `что смущает. Хвалить не надо, отмечай только существенное.\n\n` +
    // 26.10.2026, заказчица: «Добавь строку смысл прошёл/не прошёл, и тогда
    // числа не будут в норме». Смысл проверяется здесь, внутри завода, а не
    // отдельным заданием дежурному после замера.
    `СМЫСЛ — последней строкой разбора. «Смысл: прошёл», только если все ` +
    `четыре да: 1) шутка понятна без звука, по одним действиям; 2) первые ` +
    `секунды удивляют сразу, с первого кадра; 3) видна кульминация — самый ` +
    `сильный момент; 4) последний кадр понятен без пояснений и зовёт ` +
    `посмотреть ещё раз. Иначе «Смысл: не прошёл — <главная причина>».\n\n` +
    `РЕПЛИКА: дословно, как её слышно, со знаками препинания — по ней ` +
    `проверяют, не проглотил ли герой окончание.\n\n` +
    `МЕТКА: одно-два слова, кто в кадре; по ней ролик узнают до названия.\n\n` +
    `ПЯТЬ ЗАГОЛОВКОВ в кадр: надпись сверху первые три секунды, 2-5 слов, ` +
    `по-русски, без точки. Они должны цеплять и работать вместе с репликой, ` +
    `а не пересказывать её.`;
}

export function buildCausalReviewPrompt(
  { targetPlatformLabel, causalPattern },
) {
  if (!hasCausalPattern(causalPattern)) {
    throw new TypeError("causal pattern is required");
  }
  return `Площадка: ${targetPlatformLabel}. Проверь только одно: сохраняет ли ` +
    `показанный ролик этот абстрактный причинный паттерн:\n` +
    `${JSON.stringify(causalPattern)}\n\n` +
    `Верни YES, если причинная последовательность и развязка видимо сохранены; ` +
    `NO, если они явно нарушены; UNCERTAIN, если по ролику нельзя надёжно решить. ` +
    `Это advisory signal: не принимай решение за владельца. Не делай полный ` +
    `разбор, не оценивай речь, заголовки или общее качество.`;
}

export function parseCausalReviewPayload(payload) {
  const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
  const value = parsed?.causal_pattern_preserved;
  if (
    !CAUSAL_REVIEW_SCHEMA.properties.causal_pattern_preserved.enum.includes(
      value,
    )
  ) {
    throw new TypeError("malformed causal review response");
  }
  return value;
}

export async function executeCausalEnrichment({ analyze, persist, onFailure }) {
  try {
    const value = parseCausalReviewPayload(await analyze());
    const persisted = await persist(value);
    return { outcome: persisted ? "UPDATED" : "STALE", value };
  } catch (error) {
    await onFailure?.(error);
    return { outcome: "FAILED", value: null };
  }
}
