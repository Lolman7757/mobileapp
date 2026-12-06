import { Stack } from 'expo-router';

import { usePushNotifications } from '@/lib/push';
import { PushPrompt } from '@/ui';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  usePushNotifications();
  return (
    <>
      <PushPrompt />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="coach-edit" />
        <Stack.Screen name="training/[id]/index" />
        <Stack.Screen name="training/[id]/edit" />
        <Stack.Screen name="coach/[id]" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="venues" />
      </Stack>
    </>
  );
}
