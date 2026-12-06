// Веб-версия lib/push.ts: в браузере (предпросмотр и e2e) push не используем
// и не загружаем expo-notifications.

export type PushStatus = 'granted' | 'undetermined' | 'denied' | 'unsupported';

export async function registerForPush(): Promise<void> {}

export async function unregisterPush(): Promise<void> {}

export async function getPushStatus(): Promise<PushStatus> {
  return 'unsupported';
}

export function usePushStatus(): { status: PushStatus | null; enable: () => Promise<void> } {
  return { status: 'unsupported', enable: async () => {} };
}

export function pushPromptSeen(): boolean {
  return true;
}

export function markPushPromptSeen(): void {}

export function usePushNotifications(): void {}
