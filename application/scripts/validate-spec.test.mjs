import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateRepository } from './validate-spec.mjs';

const tempDirs = [];

function createTempRepo(files) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'piano-trainer-spec-test-'));
  tempDirs.push(rootDir);

  fs.mkdirSync(path.join(rootDir, 'docs', 'spec'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'docs', 'tasks', 'open'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'docs', 'tasks', 'closed'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'docs', 'tasks', 'rejected'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'application', 'src'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'application', 'e2e'), { recursive: true });

  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  }

  return rootDir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('validate-spec.mjs', () => {
  it('passes for valid spec, tasks, and @req test coverage', () => {
    const rootDir = createTempRepo({
      'docs/spec/midi.md': [
        '# MIDI',
        '',
        '## input — Вход',
        '',
        '### `midi.input.note-on` — Приём нажатий',
        '- **Статус:** `active`',
        '- **Приоритет:** `must`',
        '- **Описание:** Принимает Note On.',
      ].join('\n'),
      'docs/tasks/open/TASK-001-midi-note-on.md': [
        '---',
        'id: TASK-001',
        'title: Реализовать Note On',
        'status: open',
        'spec_refs:',
        '  - midi.input.note-on',
        'created: 2026-12-10',
        'updated: 2026-12-10',
        '---',
      ].join('\n'),
      'application/src/midi.test.ts': [
        '// @req midi.input.note-on',
        'export const ok = true;',
      ].join('\n'),
    });

    const result = validateRepository({ rootDir, strictCoverage: true });
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.stats).toMatchObject({
      specFiles: 1,
      requirementsTotal: 1,
      requirementsActive: 1,
      requirementsActiveCovered: 1,
      tasksTotal: 1,
      reqAnnotationsFound: 1,
    });
  });

  it('reports duplicate IDs, wrong file prefixes, and broken spec_refs/@req links', () => {
    const rootDir = createTempRepo({
      'docs/spec/midi.md': [
        '### `audio.output.volume` — Неверный префикс',
        '- **Статус:** `active`',
        '',
        '### `midi.input.note-on` — Первое',
        '- **Статус:** `active`',
        '',
        '### `midi.input.note-on` — Дубликат',
        '- **Статус:** `active`',
      ].join('\n'),
      'docs/tasks/open/TASK-002-broken.md': [
        '---',
        'id: TASK-002',
        'title: Битая ссылка',
        'status: closed',
        'spec_refs:',
        '  - midi.input.missing',
        'created: 2026-12-10',
        'updated: 2026-12-10',
        '---',
      ].join('\n'),
      'docs/tasks/rejected/TASK-003-no-reason.md': [
        '---',
        'id: TASK-003',
        'title: Без причины отклонения',
        'status: rejected',
        'spec_refs: []',
        'created: 2026-12-10',
        'updated: 2026-12-10',
        '---',
      ].join('\n'),
      'application/e2e/test.spec.ts': '// @req midi.unknown.req\n',
    });

    const result = validateRepository({ rootDir });
    expect(result.errors.some((e) => e.includes('не совпадает с именем файла'))).toBe(true);
    expect(result.errors.some((e) => e.includes('Дублирующийся ID требования'))).toBe(true);
    expect(result.errors.some((e) => e.includes('не совпадает с папкой'))).toBe(true);
    expect(result.errors.some((e) => e.includes('midi.input.missing'))).toBe(true);
    expect(result.errors.some((e) => e.includes('rejection_reason'))).toBe(true);
    expect(result.errors.some((e) => e.includes('midi.unknown.req'))).toBe(true);
  });

  it('warns on uncovered active requirements and fails under strictCoverage', () => {
    const rootDir = createTempRepo({
      'docs/spec/midi.md': [
        '### `midi.input.pedal` — Педаль сустейна',
        '- **Статус:** `active`',
      ].join('\n'),
    });

    const relaxed = validateRepository({ rootDir, strictCoverage: false });
    expect(relaxed.errors).toEqual([]);
    expect(relaxed.warnings).toHaveLength(1);

    const strict = validateRepository({ rootDir, strictCoverage: true });
    expect(strict.errors).toHaveLength(1);
    expect(strict.errors[0]).toContain('midi.input.pedal');
  });
});
