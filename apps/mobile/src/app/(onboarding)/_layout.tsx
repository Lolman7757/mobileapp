import { Stack } from 'expo-router';

import { OnboardingProvider } from '@/lib/onboarding';

// Экран, который открывается первым при входе в группу.
export const unstable_settings = { initialRouteName: 'role' };

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="role" />
        <Stack.Screen name="profile-setup" />
        <Stack.Screen name="coach-setup" />
      </Stack>
    </OnboardingProvider>
  );
}
