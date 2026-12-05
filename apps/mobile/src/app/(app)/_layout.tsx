import { Stack } from 'expo-router';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="coach-edit" />
      <Stack.Screen name="training/[id]/index" />
      <Stack.Screen name="training/[id]/edit" />
      <Stack.Screen name="coach/[id]" />
    </Stack>
  );
}
