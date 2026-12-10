import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const COMMIT_TYPES = [
  'feat',
  'fix',
  'docs',
  'refactor',
  'test',
  'chore',
  'style',
  'perf',
  'ci',
  'build',
];

export const COMMIT_HEADER_REGEX = new RegExp(
  `^\\[(TASK-\\d{3,}|NO-TASK)\\]\\s+(${COMMIT_TYPES.join('|')})(?:\\([a-z0-9-]+\\))?:\\s+\\S.*$`,
);

const TASK_FOLDERS = ['open', 'closed', 'rejected'];
const SYSTEM_PREFIXES = ['Merge ', 'Revert ', 'fixup! ', 'squash! ', 'amend! '];

export function taskExists(rootDir, taskId) {
  const tasksDir = path.join(rootDir, 'docs', 'tasks');
  for (const folder of TASK_FOLDERS) {
    const folderPath = path.join(tasksDir, folder);
    if (!fs.existsSync(folderPath)) {
      continue;
    }
    const entries = fs.readdirSync(folderPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.startsWith(`${taskId}-`) && entry.name.endsWith('.md')) {
        return true;
      }
    }
  }
  return false;
}

export function validateCommitMessage(rawMessage, { rootDir }) {
  const lines = rawMessage
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => !line.startsWith('#'));

  const header = (lines[0] ?? '').trim();

  if (!header) {
    return {
      ok: false,
      error: 'Пустое сообщение коммита.',
    };
  }

  if (SYSTEM_PREFIXES.some((prefix) => header.startsWith(prefix))) {
    return { ok: true, skipped: true };
  }

  const match = header.match(COMMIT_HEADER_REGEX);
  if (!match) {
    return {
      ok: false,
      error: [
        `Некорректный формат заголовка коммита: "${header}"`,
        'Ожидается: [TASK-NNN] <type>: <short English description> (или [NO-TASK] для мелких правок)',
        `Допустимые типы: ${COMMIT_TYPES.join(', ')}`,
        'Пример: [TASK-001] feat: initialize repository structure and SPA scaffold',
      ].join('\n'),
    };
  }

  const taskRef = match[1];
  if (taskRef !== 'NO-TASK' && !taskExists(rootDir, taskRef)) {
    return {
      ok: false,
      error: `Задача "${taskRef}" не найдена в docs/tasks/{open,closed,rejected}/`,
    };
  }

  return { ok: true, taskRef, type: match[2] };
}

function runCli() {
  const msgFilePath = process.argv[2];
  if (!msgFilePath) {
    console.error('[commit-msg] Не передан путь к файлу сообщения коммита.');
    process.exitCode = 1;
    return;
  }

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(scriptDir, '..', '..');
  const rawMessage = fs.readFileSync(msgFilePath, 'utf8');
  const result = validateCommitMessage(rawMessage, { rootDir });

  if (!result.ok) {
    console.error(`[commit-msg] Ошибка:\n${result.error}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
