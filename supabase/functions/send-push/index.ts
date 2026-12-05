// Отправка push-уведомлений из очереди public.notifications через Expo Push API.
// Вызывается раз в минуту из public.run_minutely_jobs() (pg_cron + pg_net), если очередь не пуста.
// Документация Expo: https://docs.expo.dev/push-notifications/sending-notifications/
//
// Переменные окружения (supabase secrets set ...):
//   PUSH_CRON_SECRET   — общий секрет с Vault-секретом push_cron_secret, им подписан вызов из БД
//   EXPO_ACCESS_TOKEN  — необязательно: токен Expo, если в проекте включена защита отправки
//   EXPO_PUSH_URL      — необязательно: адрес Expo Push API (для локальной заглушки)
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase задает сам.
// Без зависимостей: только fetch, чтобы функция запускалась и в локальном Edge Runtime без доступа к npm.

import { renderNotification, type NotificationData, type NotificationKind } from './messages.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CRON_SECRET = Deno.env.get('PUSH_CRON_SECRET') ?? '';
const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') || 'https://exp.host/--/api/v2/push/send';
const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN') ?? '';
// Expo принимает до 100 сообщений за запрос.
const CHUNK = 100;

type QueueRow = { id: number; kind: NotificationKind; data: NotificationData; locale: string; tokens: string[] };
type Ticket = { status: 'ok' | 'error'; id?: string; message?: string; details?: { error?: string } };
type Message = { notificationId: number; token: string; payload: Record<string, unknown> };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function sendChunk(chunk: Message[]): Promise<Ticket[] | string> {
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(chunk.map((m) => m.payload)),
    });
    if (!res.ok) return `expo_http_${res.status}`;
    const json = await res.json();
    return Array.isArray(json?.data) ? (json.data as Ticket[]) : 'expo_bad_response';
  } catch (e) {
    return `expo_network: ${(e as Error).message}`;
  }
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('forbidden', { status: 403 });
  }

  const rows = await rpc<QueueRow[]>('claim_notifications', { p_limit: 300 });
  const messages: Message[] = [];
  for (const row of rows) {
    const content = renderNotification(row.kind, row.data, row.locale);
    for (const token of row.tokens) {
      messages.push({
        notificationId: row.id,
        token,
        payload: {
          to: token,
          title: content.title,
          body: content.body,
          data: { url: content.url },
          sound: 'default',
          channelId: 'default',
          priority: 'high',
        },
      });
    }
  }

  const delivered = new Set<number>();
  const errors = new Map<number, string>();
  const deadTokens = new Set<string>();
  for (let i = 0; i < messages.length; i += CHUNK) {
    const chunk = messages.slice(i, i + CHUNK);
    const result = await sendChunk(chunk);
    chunk.forEach((message, index) => {
      if (typeof result === 'string') {
        errors.set(message.notificationId, result);
        return;
      }
      const ticket = result[index];
      if (ticket?.status === 'ok') {
        delivered.add(message.notificationId);
      } else {
        const code = ticket?.details?.error ?? ticket?.message ?? 'expo_no_ticket';
        if (code === 'DeviceNotRegistered') deadTokens.add(message.token);
        errors.set(message.notificationId, code);
      }
    });
  }

  // Считаем отправленным, если ушло хотя бы на одно устройство или повторять бессмысленно
  // (у пользователя нет устройств или все его токены больше не действуют).
  const sent: number[] = [];
  const failed: Record<string, string> = {};
  for (const row of rows) {
    const pointless = row.tokens.every((token) => deadTokens.has(token));
    if (delivered.has(row.id) || pointless) sent.push(row.id);
    else failed[String(row.id)] = errors.get(row.id) ?? 'unknown';
  }

  await rpc('complete_notifications', { p_sent: sent, p_failed: failed, p_dead_tokens: [...deadTokens] });

  const summary = {
    claimed: rows.length,
    messages: messages.length,
    sent: sent.length,
    failed: Object.keys(failed).length,
    deadTokens: deadTokens.size,
  };
  console.log('send-push', JSON.stringify(summary));
  return Response.json(summary);
});
