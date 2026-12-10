import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateCommitMessage } from './validate-commit-msg.mjs';

const tempDirs = [];

function createTempRepo(taskFiles = []) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'piano-trainer-commit-test-'));
  tempDirs.push(rootDir);

  fs.mkdirSync(path.join(rootDir, 'docs', 'tasks', 'open'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'docs', 'tasks', 'closed'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'docs', 'tasks', 'rejected'), { recursive: true });

  for (const relPath of taskFiles) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, '---\nid: TASK-001\n---\n', 'utf8');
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

describe('validate-commit-msg.mjs', () => {
  it('accepts valid TASK-NNN commits with optional scope and body', () => {
    const rootDir = createTempRepo(['docs/tasks/closed/TASK-001-bootstrap-repository.md']);

    expect(
      validateCommitMessage('[TASK-001] feat: initialize repository scaffold', { rootDir }),
    ).toEqual({ ok: true, taskRef: 'TASK-001', type: 'feat' });

    expect(
      validateCommitMessage(
        '[TASK-001] fix(midi): handle zero velocity note-on\n\nDetails here.\n# git comment',
        { rootDir },
      ),
    ).toEqual({ ok: true, taskRef: 'TASK-001', type: 'fix' });
  });

  it('accepts [NO-TASK] commits and Git system commits', () => {
    const rootDir = createTempRepo();

    expect(validateCommitMessage('[NO-TASK] docs: fix typo in README', { rootDir })).toEqual({
      ok: true,
      taskRef: 'NO-TASK',
      type: 'docs',
    });

    expect(validateCommitMessage('Merge branch "main" into feature', { rootDir })).toEqual({
      ok: true,
      skipped: true,
    });
  });

  it('rejects missing task files and invalid formats', () => {
    const rootDir = createTempRepo(['docs/tasks/open/TASK-001-bootstrap-repository.md']);

    const missingTask = validateCommitMessage('[TASK-999] feat: unknown task', { rootDir });
    expect(missingTask.ok).toBe(false);
    expect(missingTask.error).toContain('TASK-999');

    const badFormat = validateCommitMessage('feat: missing task id', { rootDir });
    expect(badFormat.ok).toBe(false);
    expect(badFormat.error).toContain('Некорректный формат');

    const badType = validateCommitMessage('[TASK-001] feature: wrong type name', { rootDir });
    expect(badType.ok).toBe(false);
  });
});
