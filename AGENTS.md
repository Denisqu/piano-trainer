# AGENTS.md — Инструкции для AI-агентов

Этот файл описывает структуру репозитория, правила работы со спецификацией и задачами, а также обязательный контур проверки кода.

## 1. Структура репозитория

- `docs/spec/` — спецификация требований к приложению (один `.md`-файл на домен/фичу).
- `docs/tasks/` — задачи проекта, разложенные по папкам статусов:
  - `open/` — открытые задачи;
  - `closed/` — выполненные задачи;
  - `rejected/` — отклонённые задачи.
- `application/` — исходный код SPA-приложения (React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui), unit/component-тесты (Vitest), E2E-тесты (Playwright) и скрипт валидации спецификации.

## 2. Языковые конвенции

- Тексты спецификаций (`docs/spec/`), задач (`docs/tasks/`), `README.md` и `AGENTS.md` — **на русском языке**.
- Исходный код, имена файлов/папок, идентификаторы требований (`feature.subfeature.requirement`) и программные идентификаторы — **на английском языке**.

## 3. Работа со спецификацией (`docs/spec/`)

- Подробные правила и шаблон описаны в `docs/spec/README.md` и `docs/spec/_template.md`.
- Формат ID требования: `<feature>.<subfeature>.<requirement>` (строчные латинские буквы, цифры, дефисы; префикс `<feature>` совпадает с именем файла `<feature>.md`).
- Заголовки требований оформляются строго как:
  `### \`feature.subfeature.requirement\` — Короткое название`
- Статусы требований: `draft`, `active`, `deprecated`.
- Идентификаторы не переиспользуются. При отмене требования переводи его в `deprecated`, а не удаляй ID из истории.

## 4. Работа с задачами (`docs/tasks/`)

- Подробные правила и шаблон описаны в `docs/tasks/README.md` и `docs/tasks/_template.md`.
- Имя файла: `TASK-NNN-short-english-slug.md`.
- Поле `status` в YAML frontmatter должно строго совпадать с именем папки (`open`, `closed`, `rejected`).
- Все элементы `spec_refs` в frontmatter должны существовать в `docs/spec/`. Для инфраструктурных задач, не привязанных к продуктовым требованиям, допускается `spec_refs: []`.
- При переносе задачи в `rejected/` обязательно заполнить поле `rejection_reason` в frontmatter и раздел «Итог».
- При закрытии задачи перемести файл из `open/` в `closed/`, обнови `status: closed`, дату `updated` и заполни раздел «Итог».

## 5. Архитектура и тестируемость (`application/`)

- `src/domain/` — чистая доменная логика (TypeScript без зависимостей от React и браузерных API). Вся нетривиальная логика должна жить здесь и покрываться быстрыми unit-тестами в Vitest.
- `src/infrastructure/` — адаптеры внешнего мира (`midi/`, `storage/`, в будущем `audio/`).
  - Работа с MIDI всегда идёт через интерфейс `MidiProvider`.
  - Для тестирования в браузере и без физического пианино используется `MockMidiProvider`.
  - При запуске приложения с query-параметром `?midi=mock` (или в тестовом окружении) на `window.__PIANO_TRAINER_MIDI__` доступен типизированный test-bridge для программной эмуляции подключения устройств, `noteOn`, `noteOff`, `sustain` и сброса состояния.
- `src/features/` — продуктовые фичи (UI + локальное состояние).
- `src/components/ui/` — базовые UI-компоненты (`shadcn/ui` на Radix).
- В UI используй семантические роли/лейблы (ARIA) и стабильные `data-testid` для ключевых интерактивных и диагностических элементов, чтобы тесты были устойчивы к правкам вёрстки.

## 6. Трассируемость тестов к спецификации

- Когда тест проверяет требование из `docs/spec/`, указывай аннотацию в комментарии рядом с тестом (в `application/src/**` или `application/e2e/**`):
  `// @req feature.subfeature.requirement`
- Можно указывать несколько ID через пробел или на отдельных строках.
- Скрипт `npm run check:spec` проверяет, что все `@req` ссылаются на существующие ID, и выводит отчёт покрытия `active`-требований.

## 7. Оформление коммитов (Git)

- Все коммиты пишутся **на английском языке** в формате:
  `[TASK-NNN] <type>: <short English description>`
  (опционально со scope: `[TASK-NNN] <type>(<scope>): <short English description>`).
- Допустимые типы: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `style`, `perf`, `ci`, `build`.
- Задача `TASK-NNN` обязана существовать в `docs/tasks/{open,closed,rejected}/`.
- Для мелких технических правок без отдельной задачи (опечатки, форматирование, мелкие правки конфигов) допускается префикс `[NO-TASK]`, например: `[NO-TASK] docs: fix typo in README`.
- В репозитории настроен git hook `.githooks/commit-msg` (подключается командой `git config core.hooksPath .githooks` или `npm run hooks:install`), который автоматически валидирует формат заголовка и существование задачи через `application/scripts/validate-commit-msg.mjs`.

## 8. Обязательная проверка перед завершением задачи

Все команды выполняются из папки `application/` (в Windows PowerShell при ограничении ExecutionPolicy используй `npm.cmd`):

```bash
cd application
npm run verify
```

`npm run verify` последовательно запускает:
1. `npm run check:spec` — валидация `docs/spec/`, `docs/tasks/` и ссылок `@req` в тестах;
2. `npm run typecheck` — строгая проверка типов TypeScript;
3. `npm run lint` — ESLint;
4. `npm run format:check` — Prettier;
5. `npm run test` — unit и компонентные тесты (Vitest);
6. `npm run build` — production-сборка Vite;
7. `npm run test:e2e` — E2E-тесты в Chromium (Playwright).

Задача не считается завершённой, пока `npm run verify` не проходит без ошибок.
