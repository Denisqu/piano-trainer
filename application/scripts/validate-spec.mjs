import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIREMENT_ID_REGEX = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;
export const TASK_FILENAME_REGEX = /^(TASK-\d{3,})-[a-z0-9-]+\.md$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const VALID_SPEC_STATUSES = new Set(['draft', 'active', 'deprecated']);
export const VALID_SPEC_PRIORITIES = new Set(['must', 'should', 'could']);
export const TASK_FOLDERS = ['open', 'closed', 'rejected'];

function toPosixRelative(rootDir, fullPath) {
  return path.relative(rootDir, fullPath).split(path.sep).join('/');
}

function listMarkdownFiles(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .filter((entry) => entry.name !== 'README.md' && !entry.name.startsWith('_'))
    .map((entry) => path.join(dirPath, entry.name))
    .sort();
}

function listTestFiles(dirPath, matcher) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const results = [];
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) continue;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        stack.push(fullPath);
      } else if (entry.isFile() && matcher(entry.name)) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

export function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }

  const lines = match[1].split(/\r?\n/);
  const data = {};
  let currentArrayKey = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    if (line.startsWith('- ') && currentArrayKey) {
      const item = stripYamlQuotes(line.slice(2).trim());
      if (item) {
        data[currentArrayKey].push(item);
      }
      continue;
    }

    currentArrayKey = null;
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) {
      continue;
    }

    const key = line.slice(0, colonIndex).trim();
    let value = line.slice(colonIndex + 1).trim();

    // Strip inline comment outside quotes
    if (!value.startsWith('"') && !value.startsWith("'")) {
      const commentIdx = value.indexOf(' #');
      if (commentIdx !== -1) {
        value = value.slice(0, commentIdx).trim();
      }
    }

    if (value === '' || value === '[]') {
      if (key === 'spec_refs') {
        data[key] = [];
        if (value === '') {
          currentArrayKey = key;
        }
      } else {
        data[key] = value === '[]' ? [] : '';
      }
    } else if (value.startsWith('[') && value.endsWith(']')) {
      const inner = value.slice(1, -1).trim();
      data[key] = inner
        ? inner
            .split(',')
            .map((part) => stripYamlQuotes(part.trim()))
            .filter(Boolean)
        : [];
    } else {
      data[key] = stripYamlQuotes(value);
    }
  }

  return data;
}

function stripYamlQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1).trim();
  }
  return value;
}

function parseSpecFile(rootDir, filePath, requirements, errors) {
  const relPath = toPosixRelative(rootDir, filePath);
  const featureName = path.basename(filePath, '.md');
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  const blocks = [];
  let currentBlock = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNumber = i + 1;

    if (line.startsWith('## ')) {
      currentBlock = null;
      continue;
    }

    if (line.startsWith('### ')) {
      const backtickMatch = line.match(/^###\s+`([^`]+)`(?:\s+[—-]\s+(.+))?$/);
      if (!backtickMatch) {
        errors.push(
          `${relPath}:${lineNumber}: Заголовок требования должен иметь формат "### \`feature.subfeature.requirement\` — Название"`,
        );
        currentBlock = null;
        continue;
      }

      const id = backtickMatch[1].trim();
      const title = (backtickMatch[2] ?? '').trim();

      currentBlock = { id, title, lineNumber, relPath, status: null, priority: null };
      blocks.push(currentBlock);
      continue;
    }

    if (currentBlock) {
      const statusMatch = line.match(/^-\s+\*\*Статус:\*\*\s+`?([^`\s]+)`?/);
      if (statusMatch) {
        currentBlock.status = statusMatch[1].trim();
      }
      const priorityMatch = line.match(/^-\s+\*\*Приоритет:\*\*\s+`?([^`\s]+)`?/);
      if (priorityMatch) {
        currentBlock.priority = priorityMatch[1].trim();
      }
    }
  }

  for (const block of blocks) {
    if (!REQUIREMENT_ID_REGEX.test(block.id)) {
      errors.push(
        `${block.relPath}:${block.lineNumber}: Некорректный ID требования "${block.id}" (ожидается <feature>.<subfeature>.<requirement>)`,
      );
      continue;
    }

    const prefix = block.id.split('.')[0];
    if (prefix !== featureName) {
      errors.push(
        `${block.relPath}:${block.lineNumber}: Префикс "${prefix}" в ID "${block.id}" не совпадает с именем файла "${featureName}.md"`,
      );
    }

    if (requirements.has(block.id)) {
      const existing = requirements.get(block.id);
      errors.push(
        `${block.relPath}:${block.lineNumber}: Дублирующийся ID требования "${block.id}" (уже определён в ${existing.relPath}:${existing.lineNumber})`,
      );
      continue;
    }

    if (!block.status || !VALID_SPEC_STATUSES.has(block.status)) {
      errors.push(
        `${block.relPath}:${block.lineNumber}: У требования "${block.id}" отсутствует или некорректен Статус (допустимы: draft, active, deprecated)`,
      );
    }

    if (block.priority && !VALID_SPEC_PRIORITIES.has(block.priority)) {
      errors.push(
        `${block.relPath}:${block.lineNumber}: У требования "${block.id}" некорректный Приоритет "${block.priority}" (допустимы: must, should, could)`,
      );
    }

    requirements.set(block.id, block);
  }
}

function validateTasks(rootDir, tasksDir, requirements, errors) {
  const seenTaskIds = new Map();
  let taskCount = 0;

  for (const folder of TASK_FOLDERS) {
    const folderPath = path.join(tasksDir, folder);
    if (!fs.existsSync(folderPath)) {
      errors.push(`Отсутствует обязательная папка задач: docs/tasks/${folder}`);
      continue;
    }

    const files = listMarkdownFiles(folderPath);
    for (const filePath of files) {
      taskCount += 1;
      const relPath = toPosixRelative(rootDir, filePath);
      const fileName = path.basename(filePath);
      const nameMatch = fileName.match(TASK_FILENAME_REGEX);

      if (!nameMatch) {
        errors.push(
          `${relPath}: Имя файла задачи должно соответствовать формату TASK-NNN-short-slug.md`,
        );
      }

      const content = fs.readFileSync(filePath, 'utf8');
      const fm = parseFrontmatter(content);
      if (!fm) {
        errors.push(`${relPath}: Отсутствует YAML frontmatter`);
        continue;
      }

      const requiredFields = ['id', 'title', 'status', 'spec_refs', 'created', 'updated'];
      for (const field of requiredFields) {
        if (fm[field] === undefined || fm[field] === '') {
          errors.push(`${relPath}: В frontmatter отсутствует обязательное поле "${field}"`);
        }
      }

      if (typeof fm.id === 'string' && fm.id) {
        if (nameMatch && fm.id !== nameMatch[1]) {
          errors.push(
            `${relPath}: Поле id "${fm.id}" не совпадает с префиксом имени файла "${nameMatch[1]}"`,
          );
        }
        if (seenTaskIds.has(fm.id)) {
          errors.push(
            `${relPath}: Дублирующийся ID задачи "${fm.id}" (уже используется в ${seenTaskIds.get(fm.id)})`,
          );
        } else {
          seenTaskIds.set(fm.id, relPath);
        }
      }

      if (fm.status && fm.status !== folder) {
        errors.push(`${relPath}: Поле status "${fm.status}" не совпадает с папкой "${folder}"`);
      }

      if (
        folder === 'rejected' &&
        (!fm.rejection_reason || typeof fm.rejection_reason !== 'string')
      ) {
        errors.push(
          `${relPath}: Для отклонённой задачи обязательно заполнить поле "rejection_reason" в frontmatter`,
        );
      }

      if (typeof fm.created === 'string' && fm.created && !DATE_REGEX.test(fm.created)) {
        errors.push(`${relPath}: Поле created "${fm.created}" должно быть в формате YYYY-MM-DD`);
      }

      if (typeof fm.updated === 'string' && fm.updated && !DATE_REGEX.test(fm.updated)) {
        errors.push(`${relPath}: Поле updated "${fm.updated}" должно быть в формате YYYY-MM-DD`);
      }

      if (Array.isArray(fm.spec_refs)) {
        for (const ref of fm.spec_refs) {
          if (!requirements.has(ref)) {
            errors.push(`${relPath}: Ссылка spec_refs "${ref}" не найдена в docs/spec/`);
          }
        }
      } else if (fm.spec_refs !== undefined) {
        errors.push(`${relPath}: Поле spec_refs должно быть списком`);
      }
    }
  }

  return taskCount;
}

function scanTestAnnotations(rootDir, appDir, requirements, errors) {
  const srcTests = listTestFiles(path.join(appDir, 'src'), (name) =>
    /\.test\.(ts|tsx|js|mjs)$/.test(name),
  );
  const e2eTests = listTestFiles(path.join(appDir, 'e2e'), (name) => /\.spec\.(ts|js)$/.test(name));
  const testFiles = [...srcTests, ...e2eTests];

  const coveredIds = new Set();
  let annotationCount = 0;

  for (const filePath of testFiles) {
    const relPath = toPosixRelative(rootDir, filePath);
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

    for (let i = 0; i < lines.length; i += 1) {
      const match = lines[i].match(/^\s*\/\/\s*@req\s+(.+)$/);
      if (!match) {
        continue;
      }

      const ids = match[1]
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean);

      for (const id of ids) {
        annotationCount += 1;
        if (!requirements.has(id)) {
          errors.push(`${relPath}:${i + 1}: Аннотация @req ссылается на несуществующий ID "${id}"`);
        } else {
          coveredIds.add(id);
        }
      }
    }
  }

  return { testFileCount: testFiles.length, annotationCount, coveredIds };
}

export function validateRepository({ rootDir, strictCoverage = false }) {
  const errors = [];
  const warnings = [];

  const specDir = path.join(rootDir, 'docs', 'spec');
  const tasksDir = path.join(rootDir, 'docs', 'tasks');
  const appDir = path.join(rootDir, 'application');

  if (!fs.existsSync(specDir)) {
    errors.push('Отсутствует директория спецификации: docs/spec');
  }
  if (!fs.existsSync(tasksDir)) {
    errors.push('Отсутствует директория задач: docs/tasks');
  }

  const requirements = new Map();
  const specFiles = listMarkdownFiles(specDir);
  for (const filePath of specFiles) {
    parseSpecFile(rootDir, filePath, requirements, errors);
  }

  const taskCount = validateTasks(rootDir, tasksDir, requirements, errors);
  const { testFileCount, annotationCount, coveredIds } = scanTestAnnotations(
    rootDir,
    appDir,
    requirements,
    errors,
  );

  const activeRequirements = Array.from(requirements.values()).filter(
    (req) => req.status === 'active',
  );
  const uncoveredActive = activeRequirements.filter((req) => !coveredIds.has(req.id));

  for (const req of uncoveredActive) {
    const message = `Активное требование "${req.id}" (${req.relPath}:${req.lineNumber}) не покрыто тестами с аннотацией @req`;
    if (strictCoverage) {
      errors.push(message);
    } else {
      warnings.push(message);
    }
  }

  return {
    errors,
    warnings,
    stats: {
      specFiles: specFiles.length,
      requirementsTotal: requirements.size,
      requirementsActive: activeRequirements.length,
      requirementsActiveCovered: activeRequirements.length - uncoveredActive.length,
      tasksTotal: taskCount,
      testFilesScanned: testFileCount,
      reqAnnotationsFound: annotationCount,
    },
  };
}

function runCli() {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(scriptDir, '..', '..');
  const strictCoverage = process.argv.includes('--strict-coverage');

  const result = validateRepository({ rootDir, strictCoverage });
  const { stats, warnings, errors } = result;

  console.log(
    `[check:spec] Спецификация: файлов=${stats.specFiles}, требований=${stats.requirementsTotal} (active: ${stats.requirementsActive}, покрыто @req: ${stats.requirementsActiveCovered}), задач=${stats.tasksTotal}, тестов проверено=${stats.testFilesScanned}`,
  );

  for (const warning of warnings) {
    console.warn(`[WARN] ${warning}`);
  }

  if (errors.length > 0) {
    for (const error of errors) {
      console.error(`[ERROR] ${error}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log('[check:spec] OK');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
