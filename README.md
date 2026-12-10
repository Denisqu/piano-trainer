# Piano Trainer

Тренажёр для MIDI-пианино, помогающий учиться играть на фортепиано.

## Структура репозитория

```text
piano-trainer/
├── AGENTS.md                 # Конвенции и команды проверки для AI-агентов
├── README.md                 # Этот файл
├── docs/
│   ├── spec/                 # Спецификация требований (<feature>.md)
│   └── tasks/                # Задачи: open/, closed/, rejected/
└── application/              # SPA-приложение (React 19 + TS + Vite + Tailwind + shadcn/ui)
```

- [Спецификация требований](docs/spec/README.md)
- [Трекер задач](docs/tasks/README.md)
- [Инструкции для AI-агентов](AGENTS.md)

## Быстрый старт

Требуется Node.js 22+ (проверено на Node.js 24).

```bash
git config core.hooksPath .githooks
cd application
npm install
npx playwright install chromium
npm run dev
```

Открыть приложение с виртуальным MIDI-провайдером (для отладки без подключённого пианино):
`http://localhost:5173/?midi=mock`

## Формат коммитов

Каждый коммит привязывается к задаче из `docs/tasks/` и оформляется на английском языке:

```text
[TASK-001] feat: initialize repository structure and SPA scaffold
[TASK-012] fix(midi): handle zero-velocity note-on events
[NO-TASK] docs: fix typo in README
```

Допустимые типы: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `style`, `perf`, `ci`, `build`. Для мелких правок без задачи допускается `[NO-TASK]`.
Локальный git hook `.githooks/commit-msg` (включается командой `git config core.hooksPath .githooks` или `npm run hooks:install`) автоматически проверяет формат коммита и существование указанной задачи.

## Проверки и тестирование

Из папки `application/`:

| Команда | Назначение |
| --- | --- |
| `npm run verify` | Полный контур проверки (spec + typecheck + lint + format + unit + build + e2e) |
| `npm run check:spec` | Валидация ID спецификации, задач и покрытия `@req` |
| `npm run typecheck` | Проверка типов TypeScript |
| `npm run lint` | Проверка ESLint |
| `npm run format` | Автоформатирование Prettier |
| `npm run test` | Unit- и компонентные тесты (Vitest) |
| `npm run test:e2e` | E2E-тесты в Chromium (Playwright) |

*(В Windows PowerShell при отключённом запуске `.ps1`-скриптов используй `npm.cmd` вместо `npm`.)*
