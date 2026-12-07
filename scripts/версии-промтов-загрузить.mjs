/**
 * Разовая загрузка уже отправленных версий промтов в sent_prompts (07.12.2026).
 * Берёт <slug>-vN.json из «Генерация роликов/prompts», у которых есть
 * critic.md (без вердикта промт в бот не уходит). Время — дата файла.
 * Только для идей, которые есть в базе.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const env = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=');
  if (/^[A-Z_0-9]+=/.test(line)) env[line.slice(0, i)] = line.slice(i + 1).trim();
}
const url = env.SUPABASE_URL.replace(/\/$/, '');
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
const папка = new URL('../../Генерация роликов/prompts/', import.meta.url);

// PostgREST отдаёт не больше 1000 строк за раз — листаем.
const идеи = [];
for (let с = 0; ; с += 1000) {
  const порция = await (await fetch(`${url}/rest/v1/video_ideas?select=id,user_id,slug&slug=not.is.null&order=id&offset=${с}&limit=1000`, { headers: h })).json();
  идеи.push(...порция);
  if (порция.length < 1000) break;
}
const поSlug = new Map(идеи.map((и) => [и.slug, и]));
const строки = [];
for (const ф of readdirSync(папка)) {
  const м = ф.match(/^(.*?)-(v\d+[a-z]?)\.json$/i);
  if (!м || !поSlug.has(м[1])) continue;
  const путь = new URL(ф, папка);
  if (!existsSync(new URL(ф.replace(/\.json$/i, '.critic.md'), папка))) continue;
  let компакт;
  try { компакт = JSON.stringify(JSON.parse(readFileSync(путь, 'utf8'))); } catch { continue; }
  const и = поSlug.get(м[1]);
  строки.push({
    user_id: и.user_id, idea_id: и.id, slug: и.slug, version: м[2], prompt: компакт,
    prompt_hash: createHash('sha256').update(компакт, 'utf8').digest('hex'),
    sent_at: statSync(путь).mtime.toISOString(),
  });
}
let записано = 0;
for (let i = 0; i < строки.length; i += 200) {
  const r = await fetch(`${url}/rest/v1/sent_prompts?on_conflict=user_id,prompt_hash`, {
    method: 'POST', headers: { ...h, Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(строки.slice(i, i + 200)),
  });
  if (!r.ok) { console.log('ошибка', r.status, (await r.text()).slice(0, 200)); process.exit(1); }
  записано += (await r.json()).length;
}
console.log(`найдено версий: ${строки.length}, новых записано: ${записано}`);
