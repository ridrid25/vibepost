/**
 * Долгий вход для дежурного (заказчица 07.12.2026: «Почему нет входа?» — «Да»).
 *
 * Обычный вход Claude в командной строке живёт ограниченный срок, потом
 * «this login reached its time limit and cannot be renewed», и завод стоит
 * (04–07.12.2026). `claude setup-token` выдаёт ключ для программ без человека,
 * он живёт около года. Этот скрипт запускает его, ловит ключ из вывода и сам
 * пишет в .env как CLAUDE_CODE_OAUTH_TOKEN. Ключ на экран Claude не попадает:
 * заказчица только входит в браузере.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const корень = dirname(dirname(fileURLToPath(import.meta.url)));
const [бинарь, префикс] = process.platform === 'win32'
  ? ['cmd.exe', ['/c', 'claude']]
  : ['claude', []];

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
  // Ключ может прийти разорванным переносами экрана — склеиваем без пробелов.
  const ключ = вывод.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\s+/g, '')
    .match(/sk-ant-oat\d+-[A-Za-z0-9_-]{20,}/)?.[0];
  if (!ключ) {
    console.log('\n\nКлюч не пойман (код выхода ' + код + '). Ничего не записано.' +
      '\nЗапустите «Войти надолго.cmd» ещё раз или напишите Claude в чат.');
    process.exit(1);
  }
  const путь = join(корень, '.env');
  let env = readFileSync(путь, 'utf8');
  const строка = `CLAUDE_CODE_OAUTH_TOKEN=${ключ}`;
  env = /^CLAUDE_CODE_OAUTH_TOKEN=.*$/m.test(env)
    ? env.replace(/^CLAUDE_CODE_OAUTH_TOKEN=.*$/m, строка)
    : env.replace(/\s*$/, '\n') + строка + '\n';
  writeFileSync(путь, env);
  console.log('\n\nГОТОВО. Долгий ключ сохранён в настройках проекта.' +
    '\nДежурный будет работать на нём около года. Окно можно закрыть.');
  process.exit(0);
});
