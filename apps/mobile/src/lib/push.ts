import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { isRunningInExpoGo } from 'expo';
import type * as NotificationsModule from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

// Веб-версия этого модуля — push.web.ts (заглушки): в браузере push не используем.

const TOKEN_KEY = 'pushToken';

// В Expo Go на Android push нет с SDK 53, а сам импорт expo-notifications там пишет предупреждение.
// Поэтому модуль загружаем, только когда он нужен.
const expoGoAndroid = Platform.OS === 'android' && isRunningInExpoGo();
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications: typeof NotificationsModule | null = expoGoAndroid ? null : require('expo-notifications');

// Уведомление, пришедшее при открытом приложении, тоже показываем баннером.
Notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Почему push недоступен на этом устройстве, или null, если можно регистрироваться.
 * В Expo Go на Android push нет с SDK 53; без projectId (eas init) Expo не выдаст токен.
 */
function unsupportedReason(): string | null {
  if (!Notifications) return 'expo-go-android';
  if (!Device.isDevice) return 'simulator';
  if (!projectId()) return 'no-project-id';
  return null;
}

function projectId(): string | undefined {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/**
 * Спрашивает разрешение и привязывает устройство к пользователю.
 * Ошибки не пробрасываем: без push приложение работает как обычно.
 */
export async function registerForPush(): Promise<void> {
  const reason = unsupportedReason();
  if (reason || !Notifications) {
    if (__DEV__) console.info(`[push] пропущено: ${reason}`);
    return;
  }
  try {
    if (Platform.OS === 'android') {
      // На Android 13+ без канала система не покажет запрос разрешения.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Mashq',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (error) throw error;
    localStorage.setItem(TOKEN_KEY, token);
  } catch (e) {
    console.warn('[push] не удалось зарегистрировать устройство', e);
  }
}

/** Перед выходом из аккаунта: устройство больше не получает уведомления этого пользователя. */
export async function unregisterPush(): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  localStorage.removeItem(TOKEN_KEY);
  await supabase.rpc('unregister_push_token', { p_token: token });
}

/** Адрес экрана из уведомления (data.url), например "/training/…". */
function notificationUrl(notification: NotificationsModule.Notification): string | null {
  const url = notification.request.content.data?.url;
  return typeof url === 'string' && url.startsWith('/') ? url : null;
}

/** Регистрация устройства и переход на нужный экран по нажатию на уведомление. */
export function usePushNotifications() {
  useEffect(() => {
    if (!Notifications) return;
    const api = Notifications;
    registerForPush();

    function open(notification: NotificationsModule.Notification) {
      const url = notificationUrl(notification);
      if (!url) return;
      router.push(url as Href);
      api.clearLastNotificationResponse();
    }

    // Приложение было закрыто и открылось нажатием на уведомление.
    const last = api.getLastNotificationResponse();
    if (last?.notification) open(last.notification);

    const tapped = api.addNotificationResponseReceivedListener((response) => open(response.notification));
    // Пришло при открытом приложении: данные на экранах (записи, расписание) могли измениться.
    const received = api.addNotificationReceivedListener(() => queryClient.invalidateQueries());
    return () => {
      tapped.remove();
      received.remove();
    };
  }, []);
}
