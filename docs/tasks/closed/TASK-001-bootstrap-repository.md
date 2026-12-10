---
id: TASK-001
title: Инициализация структуры репозитория и каркаса SPA-приложения
status: closed
spec_refs: []
created: 2026-12-10
updated: 2026-12-10
---

## Цель
Подготовить понятную структуру репозитория (`docs/spec`, `docs/tasks`, `application`, `AGENTS.md`) и базовый каркас SPA-приложения на современном стеке с полным контуром автоматического тестирования для AI-агентов.

## Детали реализации
- Документация: шаблоны и правила в `docs/spec/` и `docs/tasks/`, инструкции для AI-агентов в `AGENTS.md`, обзорный `README.md`.
- SPA-стек в `application/`: React 19, TypeScript (`strict: true`), Vite, Tailwind CSS v4, shadcn/ui (Radix), ESLint, Prettier.
- Тестовый контур: Vitest + React Testing Library, Playwright (Chromium), чистый доменный MIDI-слой (`src/domain/midi/`), `WebMidiProvider` + `MockMidiProvider` с browser test-bridge (`?midi=mock` → `window.__PIANO_TRAINER_MIDI__`), адаптер локального хранилища (`src/infrastructure/storage/`), скрипт валидации `scripts/validate-spec.mjs` и единая команда `npm run verify`.
- Правила коммитов и git hook: `.githooks/commit-msg` + `scripts/validate-commit-msg.mjs` проверяют формат `[TASK-NNN] <type>: <description>` (или `[NO-TASK]`) и существование задачи в `docs/tasks/`.

## Критерии готовности (DoD)
- [x] Созданы структура `docs/spec/`, `docs/tasks/{open,closed,rejected}/`, `AGENTS.md` и обновлён `README.md`
- [x] Настроен каркас SPA-приложения в `application/` с базовым UI и Mock MIDI-слоем
- [x] Реализован и покрыт тестами валидатор спецификации и задач (`validate-spec.mjs`)
- [x] Настроен и покрыт тестами git hook валидации коммитов (`.githooks/commit-msg`)
- [x] Полностью проходит `npm run verify` (включая unit-, component- и E2E-тесты)

## Итог
Репозиторий, правила коммитов (`.githooks/commit-msg`) и каркас SPA-приложения успешно развёрнуты. Все проверки (`check:spec`, `typecheck`, `lint`, `format:check`, `test`, `build`, `test:e2e` в Chromium) проходят без ошибок.
