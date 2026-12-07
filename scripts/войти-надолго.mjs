/**
 * Долгий вход для дежурного (заказчица 07.12.2026: «Почему нет входа?» — «Да»).
 *
 * Обычный вход Claude в командной строке живёт ограниченный срок, потом
 * «this login reached its time limit and cannot be renewed», и завод стоит
 * (04–07.12.2026). `claude setup-token` выдаёт ключ для программ без человека,
 * он живёт около года. Этот скрипт запускает его, ловит ключ из вывода,
 * проверяет его живым запросом и только тогда пишет в .env как
 * CLAUDE_CODE_OAUTH_TOKEN. Ключ на экран Claude не попадает: заказчица только
 * входит в браузере.
 */
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const корень = dirname(dirname(fileURLToPath(import.meta.url)));
const [бинарь, префикс] = process.platform === 'win32'
  ? ['cmd.exe', ['/c', 'claude']]
  : ['claude', []];

/**
 * Ключ может прийти разорванным переносами экрана. 07.12 склейка всего текста
 * без пробелов прилепила к ключу следующее слово — 401 «token is invalid».
 * Поэтому собираем несколько кандидатов и берём тот, что реально пускает.
 */
function кандидаты(вывод) {
  const чистый = вывод.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '');
  const найдено = new Set();
  // 1) ключ целиком на одной строке
  for (const м of чистый.matchAll(/sk-ant-oat\d+-[A-Za-z0-9_-]{20,}/g)) найдено.add(м[0]);
  // 2) ключ, разорванный переносами внутри своего абзаца
  for (const абзац of чистый.split(/\n[ \t]*\n/)) {
    const склеен = абзац.replace(/\s+/g, '');
    const м = склеен.match(/sk-ant-oat\d+-[A-Za-z0-9_-]{20,}$/);
    if (м) найдено.add(м[0]);
  }
  return [...найдено];
}

function пускает(ключ) {
  const р = spawnSync(бинарь, [...префикс, '-p', 'Reply with exactly: OK', '--model', 'haiku'], {
    cwd: корень,
    env: { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: ключ },
    encoding: 'utf8',
    timeout: 120000,
  });
  return !/Failed to authenticate|invalid|401/i.test(`${р.stdout}${р.stderr}`) && /OK/.test(р.stdout ?? '');
}

let вывод = '';
const дитя = spawn(бинарь, [...префикс, 'setup-token'], {
  cwd: корень,
  stdio: ['inherit', 'pipe', 'inherit'],
});
дитя.stdout.on('data', (кусок) => {
  process.stdout.write(кусок);
  вывод += кусок.toString('utf8');
});

дитя.on('exit', (код) => {
  const список = кандидаты(вывод);
  console.log(`\n\nПроверяю ключ (${список.length} вариант(а))…`);
  const ключ = список.find(пускает);
  if (!ключ) {
    console.log('Рабочий ключ не пойман (код выхода ' + код + '). Ничего не записано.' +
      '\nНапишите Claude в чат: «Войти надолго не сработало».');
    process.exit(1);
  }
  const путь = join(корень, '.env');
  let env = readFileSync(путь, 'utf8');
  const строка = `CLAUDE_CODE_OAUTH_TOKEN=${ключ}`;
  env = /^CLAUDE_CODE_OAUTH_TOKEN=.*$/m.test(env)
    ? env.replace(/^CLAUDE_CODE_OAUTH_TOKEN=.*$/m, строка)
    : env.replace(/\s*$/, '\n') + строка + '\n';
  writeFileSync(путь, env);
  console.log('\nГОТОВО. Ключ проверен и сохранён в настройках проекта.' +
    '\nДежурный будет работать на нём около года. Окно можно закрыть.');
  process.exit(0);
});
