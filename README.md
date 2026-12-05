# Mashq

Приложение для записи на футбольные тренировки в Ташкенте: тренеры публикуют тренировки, игроки записываются. Рабочее название — Mashq.

## Что внутри

```
apps/mobile      Expo (React Native) — приложение для игроков и тренеров
apps/admin       Next.js — веб-админка
packages/shared  общие типы БД, валидация, районы Ташкента, форматирование телефонов
supabase/        миграции, тесты БД, Edge Function отправки SMS
docs/            ТЗ, план, архитектура, настройка
```

Документы: [ТЗ](docs/SPEC.md) · [План](docs/PLAN.md) · [Архитектура](docs/ARCHITECTURE.md) · [Настройка Supabase, SMS и админа](docs/SETUP.md)

## Быстрый старт (Windows / macOS)

Нужно: Node.js 22+, телефон с приложением **Expo Go** (App Store / Google Play).

```bash
corepack enable          # включает pnpm
pnpm install
```

### 1. База данных

Проще всего бесплатный проект в облаке Supabase, пошагово: [docs/SETUP.md](docs/SETUP.md#1-проект-supabase-в-облаке).
Альтернатива: локальный Supabase (`pnpm db:start`), но для него нужен Docker Desktop.

### 2. Мобильное приложение

```bash
cp apps/mobile/.env.example apps/mobile/.env   # на Windows: copy apps\mobile\.env.example apps\mobile\.env
# впишите URL проекта и publishable key из Supabase
pnpm mobile
```

Отсканируйте QR-код из терминала камерой (iPhone) или в Expo Go (Android). Телефон и компьютер должны быть в одной Wi-Fi сети. Если не подключается, запустите `pnpm --filter mobile start --tunnel`.

Вход без реальных SMS: тестовые номера `+998 90 000 00 01`, `…02`, `…03`, код `123456` (как их добавить в облачный проект — в [SETUP.md](docs/SETUP.md#2-вход-по-телефону)).

### 3. Админка

```bash
cp apps/admin/.env.example apps/admin/.env.local
pnpm admin               # http://localhost:3000
```

Как создать первого администратора — [docs/SETUP.md](docs/SETUP.md#4-первый-администратор).

## Проверки

```bash
pnpm typecheck
pnpm lint
pnpm --filter @repo/shared test
pnpm db:test             # тесты правил доступа в БД (нужен локальный Supabase)
```

Те же проверки запускает CI на каждый PR.
