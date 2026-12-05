// Веб-версия lib/push.ts: в браузере (предпросмотр и e2e) push не используем
// и не загружаем expo-notifications.

export async function registerForPush(): Promise<void> {}

export async function unregisterPush(): Promise<void> {}

export function usePushNotifications(): void {}
