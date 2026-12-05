# Настройка Supabase, SMS и админки

## 1. Проект Supabase в облаке

1. Создайте проект на [supabase.com](https://supabase.com) (регион: Frankfurt, ближайший к Ташкенту).
2. Примените миграции из репозитория:
   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <ref из URL проекта>
   pnpm exec supabase db push
   ```
3. Скопируйте в `.env` мобильного приложения и `.env.local` админки:
   - Project URL → `EXPO_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key (Settings → API Keys) → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

> Напоминание: до публичного запуска нужно решить вопрос хранения персональных данных в Узбекистане, см. [ARCHITECTURE.md](ARCHITECTURE.md).

## 2. Вход по телефону

Authentication → Sign In / Providers → **Phone**:
- включить Phone и регистрацию по телефону;
- если просит выбрать SMS-провайдера, выберите Twilio с любыми значениями: реальная отправка идет через хук (шаг 3), провайдер не вызывается;
- в **Test Phone Numbers and OTPs** добавьте `998900000001=123456,998900000002=123456,998900000003=123456`. На эти номера SMS не отправляются, код всегда `123456`.

## 3. SMS через Eskiz.uz

1. Заключите договор с [Eskiz](https://eskiz.uz), зарегистрируйте имя отправителя и шаблон текста. Текст в функции: `Mashq: kirish kodi 123456. Код для входа: 123456` — шаблон в Eskiz должен ему соответствовать (меняется в `supabase/functions/send-sms/index.ts`).
2. Задеплойте функцию: `pnpm exec supabase functions deploy send-sms --no-verify-jwt`
3. Authentication → Hooks → **Send SMS hook** → тип HTTPS, URL `https://<ref>.supabase.co/functions/v1/send-sms`. Нажмите Generate secret.
4. Сохраните секреты функции:
   ```bash
   pnpm exec supabase secrets set SEND_SMS_HOOK_SECRETS="v1,whsec_..." ESKIZ_EMAIL=... ESKIZ_PASSWORD=... ESKIZ_FROM=<имя отправителя>
   ```
Пока `ESKIZ_EMAIL` не задан, функция не отправляет SMS и пишет код в логи (Edge Functions → send-sms → Logs).

## 4. Первый администратор

1. Authentication → Users → **Add user** → email и пароль, отметьте Auto Confirm.
2. SQL Editor:
   ```sql
   insert into public.profiles (id, role, first_name, last_name)
   select id, 'admin', 'Имя', 'Фамилия' from auth.users where email = 'admin@example.com';
   ```
3. Войдите в админку с этим email и паролем.

Стать админом через приложение нельзя: роль `admin` выдается только так.

## Локальный Supabase (по желанию)

Нужен Docker Desktop.
```bash
cp supabase/.env.example supabase/.env   # впишите любой секрет вида v1,whsec_<base64>
pnpm db:start                            # выведет URL и ключи для .env
pnpm db:reset                            # пересоздать БД из миграций
pnpm db:test                             # тесты правил доступа
pnpm db:types                            # обновить типы после изменения схемы
```
Тестовые номера уже прописаны в `supabase/config.toml`. Чтобы телефон с Expo Go видел локальный Supabase, в `EXPO_PUBLIC_SUPABASE_URL` укажите IP компьютера в локальной сети вместо `127.0.0.1`.
