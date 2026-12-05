import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { ClientTrainingDetail } from '@/screens/ClientTrainingDetail';
import { CoachTrainingDetail } from '@/screens/CoachTrainingDetail';
import { useSession } from '@/lib/session';
import { useTraining } from '@/lib/trainings-api';
import { Button, Screen, colors } from '@/ui';

/** Карточка тренировки: тренер видит управление своей тренировкой, остальные — запись. */
export default function TrainingDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const isCoach = profile?.role === 'coach';
  // Клиенту своя тренировка не бывает: таблицу запрашиваем только для тренера.
  const { data: training, isLoading, refetch, isRefetching } = useTraining(id, { enabled: isCoach });
  const own = isCoach && training?.coach_id === profile?.id;

  if (isCoach && isLoading) {
    return (
      <Screen>
        <Button variant="ghost" title={`‹ ${t('common.back')}`} onPress={() => router.back()} />
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }
  if (own && training) {
    return <CoachTrainingDetail training={training} refetch={refetch} refreshing={isRefetching} />;
  }
  return <ClientTrainingDetail id={id} />;
}
