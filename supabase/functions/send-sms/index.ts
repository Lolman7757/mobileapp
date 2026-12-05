// Send SMS Hook для Supabase Auth: отправляет OTP-код через Eskiz.uz.
// Документация хука: https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook
//
// Переменные окружения (supabase secrets set ...):
//   SEND_SMS_HOOK_SECRETS  — секрет хука из Dashboard → Authentication → Hooks ("v1,whsec_...")
//   ESKIZ_EMAIL, ESKIZ_PASSWORD — учетные данные кабинета Eskiz
//   ESKIZ_FROM             — имя отправителя (по умолчанию 4546, тестовый номер Eskiz)
// Без ESKIZ_EMAIL функция не отправляет SMS, а пишет код в лог. Так удобно разрабатывать локально.

import { Webhook } from 'npm:standardwebhooks@1.0.0';

const ESKIZ_API = Deno.env.get('ESKIZ_API_URL') ?? 'https://notify.eskiz.uz/api';

type HookPayload = { user: { phone: string }; sms: { otp: string } };

const hookSecret = (Deno.env.get('SEND_SMS_HOOK_SECRETS') ?? '').replace('v1,whsec_', '');
const eskizEmail = Deno.env.get('ESKIZ_EMAIL');
const eskizPassword = Deno.env.get('ESKIZ_PASSWORD');
const eskizFrom = Deno.env.get('ESKIZ_FROM') ?? '4546';

// Токен Eskiz живет ~30 дней. Кешируем в памяти инстанса и обновляем при 401.
let eskizToken: string | null = null;

async function eskizLogin(): Promise<string> {
  const form = new FormData();
  form.append('email', eskizEmail!);
  form.append('password', eskizPassword!);
  const res = await fetch(`${ESKIZ_API}/auth/login`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Eskiz login failed: ${res.status}`);
  const json = await res.json();
  const token = json?.data?.token;
  if (!token) throw new Error('Eskiz login: no token in response');
  return token;
}

async function eskizSend(phone: string, message: string, retry = true): Promise<void> {
  eskizToken ??= await eskizLogin();
  const form = new FormData();
  form.append('mobile_phone', phone.replace(/\D/g, ''));
  form.append('message', message);
  form.append('from', eskizFrom);
  const res = await fetch(`${ESKIZ_API}/message/sms/send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${eskizToken}` },
    body: form,
  });
  if (res.status === 401 && retry) {
    eskizToken = null;
    return eskizSend(phone, message, false);
  }
  if (!res.ok) throw new Error(`Eskiz send failed: ${res.status} ${await res.text()}`);
}

function hookError(message: string, status = 500) {
  return new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (!hookSecret) return hookError('SEND_SMS_HOOK_SECRETS is not configured');

  const payload = await req.text();
  let data: HookPayload;
  try {
    data = new Webhook(hookSecret).verify(payload, Object.fromEntries(req.headers)) as HookPayload;
  } catch {
    return hookError('Invalid webhook signature', 401);
  }

  const { phone } = data.user;
  // Текст должен совпадать с шаблоном, одобренным в кабинете Eskiz.
  const message = `Mashq: kirish kodi ${data.sms.otp}. Код для входа: ${data.sms.otp}`;

  if (!eskizEmail || !eskizPassword) {
    console.log(`[send-sms] DEV: код для ${phone}: ${data.sms.otp}`);
    return new Response(null, { status: 200 });
  }

  try {
    await eskizSend(phone, message);
    return new Response(null, { status: 200 });
  } catch (error) {
    console.error('[send-sms]', error);
    return hookError('Failed to send SMS');
  }
});
