# Настройка Supabase, SMS, push и админки

## 1. Проект Supabase в облаке

1. Создайте проект на [supabase.com](https://supabase.com) (регион: Frankfurt, ближайший к Ташкенту).
2. Подключите GitHub (рекомендуется): Project Settings → Integrations → GitHub → репозиторий `Lolman7757/mobileapp`, Working directory `.`, включить **Deploy to production**, ветка `main`.
   При каждом мердже в `main` Supabase сам применит новые миграции и задеплоит функции `send-sms` и `send-push` (они объявлены в `supabase/config.toml`).
   Настройки Auth, хуки и секреты из репозитория **не** переносятся: их задают в панели (шаги 2–5 ниже).

   Без интеграции то же самое делает CLI:
   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <ref из URL проекта>
   pnpm exec supabase db push
   ```
   Не смешивайте способы. Если миграции один раз вставили вручную через SQL Editor, история миграций пуста, и интеграция попробует применить их заново и упадет. Тогда сначала: `pnpm exec supabase migration repair --status applied <версии>`.
3. Скопируйте в `.env` мобильного приложения и `.env.local` админки:
   - Project URL → `EXPO_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key (Settings → API Keys) → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

4. Запуск в Expo Go с облачной базой: в `apps/mobile/.env` две строки выше, затем из `apps/mobile` выполните `npx expo start` и отсканируйте QR в Expo Go. Телефон и компьютер могут быть в разных сетях: облако доступно отовсюду. Для входа нужен шаг 2 (тестовые номера).

Если проверка **Supabase Preview** в GitHub красная, миграции не применились: откройте ее, там текст ошибки.

> Напоминание: до публичного запуска нужно решить вопрос хранения персональных данных в Узбекистане, см. [ARCHITECTURE.md](ARCHITECTURE.md).

## 2. Вход по телефону

Authentication → Sign In / Providers → **Phone**:
- включить Phone и регистрацию по телефону;
- если просит выбрать SMS-провайдера, выберите Twilio с любыми значениями: реальная отправка идет через хук (шаг 3), провайдер не вызывается;
- в **Test Phone Numbers and OTPs** добавьте `998900000001=123456,998900000002=123456,998900000003=123456`. На эти номера SMS не отправляются, код всегда `123456`.

Authentication → Sign In / Providers → **Email**: выключите **Allow new users to sign up**. Вход по email остается для админки, а создать аккаунт по email без телефона нельзя (база это тоже запрещает: онбординг требует телефон).

Пункт 6 ниже — что поменять перед публичным запуском.

## 3. SMS через Eskiz.uz

1. Заключите договор с [Eskiz](https://eskiz.uz), зарегистрируйте имя отправителя и шаблон текста. Текст в функции: `Mashq: kirish kodi 123456. Код для входа: 123456` — шаблон в Eskiz должен ему соответствовать (меняется в `supabase/functions/send-sms/index.ts`).
2. Функция `send-sms` деплоится сама при мердже в `main` (интеграция GitHub). Без интеграции: `pnpm exec supabase functions deploy send-sms --no-verify-jwt --use-api`.
3. Authentication → Hooks → **Send SMS hook** → тип HTTPS, URL `https://<ref>.supabase.co/functions/v1/send-sms`. Нажмите Generate secret.
4. Сохраните секреты функции в Edge Functions → Secrets (или через CLI):
   ```bash
   pnpm exec supabase secrets set SEND_SMS_HOOK_SECRETS="v1,whsec_..." ESKIZ_EMAIL=... ESKIZ_PASSWORD=... ESKIZ_FROM=<имя отправителя>
   ```
   `SEND_SMS_HOOK_SECRETS` нужен сразу, `ESKIZ_*` — когда будет договор.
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

## 5. Push-уведомления

Как работает: события (запись, отмена, напоминание, решение по анкете) попадают в очередь `public.notifications`. Раз в минуту `pg_cron` запускает `run_minutely_jobs()`. Она ставит напоминания за 2 часа, переводит прошедшие тренировки в `completed` и, если очередь не пуста, вызывает функцию `send-push`. Функция отправляет уведомления через Expo Push API на языке получателя.

### Сервер

1. Придумайте длинный случайный секрет (например, `openssl rand -hex 32` или любой генератор паролей на 40+ символов).
2. Функция `send-push` деплоится сама при мердже в `main` (без интеграции: `pnpm exec supabase functions deploy send-push --no-verify-jwt --use-api`). Секрет сохраните в Edge Functions → Secrets под именем `PUSH_CRON_SECRET` (или `pnpm exec supabase secrets set PUSH_CRON_SECRET=<секрет>`).
3. SQL Editor (тот же секрет, адрес проекта без `/` в конце):
   ```sql
   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
   select vault.create_secret('<секрет>', 'push_cron_secret');
   ```
4. Проверка: Integrations → Cron → задача `mashq-minutely` выполняется каждую минуту; Edge Functions → send-push → Logs.

Пока секретов в Vault нет, уведомления копятся в очереди и не отправляются, остальное работает.

### Приложение

В Expo Go на Android push не работают (с SDK 53), нужна своя сборка.

1. Аккаунт на [expo.dev](https://expo.dev), затем в `apps/mobile`:
   ```bash
   npm i -g eas-cli
   eas login
   eas init        # пропишет extra.eas.projectId в app.json, закоммитьте это изменение
   ```
2. **Android (FCM)**:
   - В [Firebase Console](https://console.firebase.google.com) создайте проект и добавьте Android-приложение с package `uz.mashq.app`.
   - Скачайте `google-services.json` в `apps/mobile/` и добавьте в `app.json` → `android`: `"googleServicesFile": "./google-services.json"`.
   - Firebase → Project settings → Service accounts → Generate new private key. Загрузите этот JSON: `eas credentials` → Android → Google Service Account → FCM V1.
3. Адрес и ключ облачного Supabase для сборки (файл `.env` в сборку не попадает):
   ```bash
   eas env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co
   eas env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <publishable key>
   ```
4. Тестовая сборка: `eas build -p android --profile preview`. EAS даст ссылку на APK, установите его на телефон.
5. **iOS** — после покупки Apple Developer: `eas build -p ios`, ключ APNs EAS создаст сам.
6. Если в настройках проекта Expo включена защита отправки (Access token), сохраните токен: `pnpm exec supabase secrets set EXPO_ACCESS_TOKEN=<токен>`.

Проверка: войдите в APK, разрешите уведомления. В таблице `push_tokens` появится строка. Запишитесь на тренировку этого тренера с другого аккаунта, тренеру придет push.

## 6. Перед публичным запуском

- Authentication → Phone → **Test Phone Numbers**: удалите тестовые номера. Пока они есть, любой, кто знает номер, войдет с кодом `123456`.
- Authentication → **Rate Limits** → SMS: по умолчанию 30 SMS в час на весь проект. Поднимите под ожидаемый поток (например, 300–500) и следите за расходом в кабинете Eskiz.
- Authentication → URL Configuration → Site URL: адрес админки вместо `localhost`.
- Контакт поддержки: в SQL Editor `update public.app_settings set value = '"имя_в_telegram"' where key = 'support_telegram';` (без `@`). Пока значение пустое, кнопка «Поддержка» в приложении скрыта.
- Хранение персональных данных в Узбекистане, см. [ARCHITECTURE.md](ARCHITECTURE.md).

## Локальный Supabase (по желанию)

Нужен Docker Desktop.
```bash
cp supabase/.env.example supabase/.env
pnpm db:start                            # выведет URL и ключи для .env
pnpm db:reset                            # пересоздать БД из миграций
pnpm db:test                             # тесты правил доступа
pnpm db:types                            # обновить типы после изменения схемы
```
Тестовые номера уже прописаны в `supabase/config.toml`. Чтобы телефон с Expo Go видел локальный Supabase, в `EXPO_PUBLIC_SUPABASE_URL` укажите IP компьютера в локальной сети вместо `127.0.0.1`.

Push локально: в `supabase/.env` задайте `PUSH_CRON_SECRET` (и `EXPO_PUSH_URL`, если нужна заглушка вместо Expo), перезапустите `pnpm db:start` и выполните в базе:
```sql
select vault.create_secret('http://kong:8000', 'project_url');
select vault.create_secret('<PUSH_CRON_SECRET>', 'push_cron_secret');
```
