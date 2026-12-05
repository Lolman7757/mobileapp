# Заметки для разработки

Перед работой прочитай `docs/ARCHITECTURE.md` (стек и правила) и `docs/SPEC.md` (ТЗ). Документация и тексты интерфейса на русском и узбекском (латиница).

## Команды
- `pnpm typecheck`, `pnpm lint`, `pnpm --filter @repo/shared test`, `pnpm test:functions` — перед каждым PR
- `pnpm db:start` / `pnpm db:reset` / `pnpm db:test` / `pnpm db:types` — локальный Supabase (Docker)
- Новые пакеты в мобильное приложение: `npx expo install <pkg>` из `apps/mobile`

## Правила
- Схема БД только через новые файлы в `supabase/migrations`; старые миграции не редактировать после мерджа.
- Бизнес-операции через RPC (`security definer`, `set search_path = ''`), прямые права на таблицы только для безопасных колонок. Каждая таблица с RLS и pgTAP-тестами.
- После изменения схемы запустить `pnpm db:types`: CI сверяет `packages/shared/src/database.types.ts` с миграциями.
- Каждая строка интерфейса мобильного приложения через i18n-ключ в обоих файлах `src/locales/uz.json` и `ru.json`.
- Expo SDK 58: вкладки импортировать из `expo-router/js-tabs`; доступ к группам экранов через `Stack.Protected`.
- Мерджить PR и пушить в `main` только с явного одобрения владельца проекта.
