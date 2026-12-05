import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/lib/session';
import { colors } from '@/ui';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { profile } = useSession();
  const isCoach = profile?.role === 'coach';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: isCoach ? t('tabs.schedule') : t('tabs.feed'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name={isCoach ? 'calendar-outline' : 'football-outline'} color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: t('tabs.bookings'),
          href: isCoach ? null : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="bookmark-outline" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: t('tabs.create'),
          href: isCoach ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="add-circle-outline" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
