import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';

export const GENERATION_PROVIDERS = new Set(['gemini', 'flow']);
export const TERMINAL_GENERATION_STAGES = new Set([
  'DOWNLOADED',
  'NOT_SUBMITTED',
  'SUBMITTED_NOT_DOWNLOADED',
]);
export const GENERATION_BLOCKER_CODES = new Set([
  'LOGIN_REQUIRED',
  'QUOTA_EXHAUSTED',
  'REGION_UNAVAILABLE',
  'CAPTCHA',
  'DURATION_UNAVAILABLE',
  'OTHER',
]);

export function sidecarPathForVideo(videoPath) {
  return videoPath.replace(/\.[^.]+$/, '.meta.json');
}

export function safeStem(value, fallback = 'video') {
  const stem = String(value ?? '')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[. -]+|[. -]+$/g, '')
    .slice(0, 90);
  return stem || fallback;
}

export function parseClaudeGenerationEnvelope(raw) {
  const outer = typeof raw === 'string' ? JSON.parse(raw.trim()) : raw;
  if (!outer || typeof outer !== 'object') throw new Error('claude_envelope_missing');
  if (outer.is_error) throw new Error(`claude_error:${String(outer.result ?? 'unknown').slice(0, 300)}`);

  let result = outer.structured_output ?? outer.result;
  if (typeof result === 'string') {
    const fenced = result.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
    result = JSON.parse((fenced ?? result).trim());
  }
  if (!result || typeof result !== 'object') throw new Error('operator_result_missing');
  if (!TERMINAL_GENERATION_STAGES.has(result.stage)) {
    throw new Error(`operator_stage_invalid:${String(result.stage ?? '')}`);
  }
  if (!GENERATION_PROVIDERS.has(result.provider)) {
    throw new Error(`operator_provider_invalid:${String(result.provider ?? '')}`);
  }
  if (result.blocker_code != null && !GENERATION_BLOCKER_CODES.has(result.blocker_code)) {
    throw new Error(`operator_blocker_invalid:${String(result.blocker_code)}`);
  }
  return result;
}

export function assertDownloadedFile(downloadPath, stagingDir) {
  if (!downloadPath) throw new Error('download_path_missing');
  const absolute = resolve(String(downloadPath));
  const root = realpathSync(stagingDir);
  const parent = existsSync(dirname(absolute)) ? realpathSync(dirname(absolute)) : dirname(absolute);
  const resolvedFile = join(parent, basename(absolute));
  const rel = relative(root, resolvedFile);
  if (!rel || rel.startsWith('..') || resolve(root, rel) !== resolvedFile) {
    throw new Error('download_path_outside_staging');
  }
  if (!existsSync(resolvedFile)) throw new Error('download_file_missing');
  if (!['.mp4', '.mov', '.webm'].includes(extname(resolvedFile).toLowerCase())) {
    throw new Error('download_type_unsupported');
  }
  return resolvedFile;
}

export function parseGenerationSidecar(value) {
  const meta = typeof value === 'string' ? JSON.parse(value) : value;
  if (!meta || typeof meta !== 'object') throw new Error('generation_sidecar_invalid');
  if (!/^[0-9a-f-]{36}$/i.test(String(meta.ideaId ?? ''))) throw new Error('generation_idea_id_invalid');
  if (!/^[0-9a-f-]{36}$/i.test(String(meta.generationJobId ?? ''))) throw new Error('generation_job_id_invalid');
  if (!/^[0-9a-f]{64}$/i.test(String(meta.deliveryId ?? ''))) throw new Error('generation_delivery_id_invalid');
  if (!GENERATION_PROVIDERS.has(meta.provider)) throw new Error('generation_provider_invalid');
  return {
    taskPath: null,
    generationSidecarPath: meta.generationSidecarPath ?? null,
    ideaId: String(meta.ideaId),
    generationJobId: String(meta.generationJobId),
    deliveryId: String(meta.deliveryId).toLowerCase(),
    provider: meta.provider,
    slug: String(meta.slug ?? ''),
    name: String(meta.name ?? '').slice(0, 200),
    caption: String(meta.caption ?? '').slice(0, 1024),
    prompt: String(meta.prompt ?? '').slice(0, 20_000),
  };
}
