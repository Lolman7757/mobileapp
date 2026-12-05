import {
  DEFAULT_CANCEL_HOURS,
  type AgeGroup,
  type Attendee,
  type CoachPublicProfile,
  type FeedTraining,
  type MyBooking,
  type TrainingLevel,
} from '@repo/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type FeedFilters = {
  /** "YYYY-MM-DD" или null — все ближайшие. */
  date: string | null;
  district: string | null;
  level: TrainingLevel | null;
  ageGroup: AgeGroup | null;
  /** 0 — только бесплатные, null — любая цена. */
  maxPrice: number | null;
};

export const emptyFilters: FeedFilters = {
  date: null,
  district: null,
  level: null,
  ageGroup: null,
  maxPrice: null,
};

export const FEED_PAGE_SIZE = 30;

const keys = {
  feed: (filters: FeedFilters) => ['feed', 'list', filters] as const,
  feedOne: (id: string) => ['feed', 'one', id] as const,
  coach: (id: string) => ['feed', 'coach', id] as const,
  myBookings: ['bookings', 'mine'] as const,
  attendees: (trainingId: string) => ['bookings', 'attendees', trainingId] as const,
  cancelHours: ['settings', 'client_cancel_hours'] as const,
};

/** Лента: опубликованные будущие тренировки одобренных тренеров, по страницам. */
export function useFeed(filters: FeedFilters) {
  return useInfiniteQuery({
    queryKey: keys.feed(filters),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('list_trainings', {
        p_date: filters.date ?? undefined,
        p_district: filters.district ?? undefined,
        p_level: filters.level ?? undefined,
        p_age_group: filters.ageGroup ?? undefined,
        p_max_price: filters.maxPrice ?? undefined,
        p_limit: FEED_PAGE_SIZE,
        p_offset: pageParam,
      });
      if (error) throw error;
      return data as FeedTraining[];
    },
    getNextPageParam: (last, pages) => (last.length < FEED_PAGE_SIZE ? undefined : pages.length * FEED_PAGE_SIZE),
  });
}

/** Одна тренировка глазами клиента (любой статус). null — скрыта или тренер недоступен. */
export function useFeedTraining(id: string, enabled = true) {
  return useQuery({
    queryKey: keys.feedOne(id),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_trainings', {
        p_id: id,
      });
      if (error) throw error;
      return ((data as FeedTraining[])[0] ?? null) as FeedTraining | null;
    },
  });
}

export function useCoachPublic(coachId: string) {
  return useQuery({
    queryKey: keys.coach(coachId),
    queryFn: async () => {
      const [profile, trainings] = await Promise.all([
        supabase.rpc('coach_public_profile', { p_coach_id: coachId }),
        supabase.rpc('list_trainings', { p_coach_id: coachId, p_limit: 50 }),
      ]);
      if (profile.error) throw profile.error;
      if (trainings.error) throw trainings.error;
      return {
        profile: ((profile.data as CoachPublicProfile[])[0] ?? null) as CoachPublicProfile | null,
        trainings: trainings.data as FeedTraining[],
      };
    },
  });
}

export function useMyBookings() {
  return useQuery({
    queryKey: keys.myBookings,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_bookings');
      if (error) throw error;
      return data as MyBooking[];
    },
  });
}

/** За сколько часов до начала клиент еще может отменить запись. */
export function useCancelHours(): number {
  const { data } = useQuery({
    queryKey: keys.cancelHours,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'client_cancel_hours')
        .maybeSingle();
      if (error) throw error;
      return typeof data?.value === 'number' ? data.value : DEFAULT_CANCEL_HOURS;
    },
  });
  return data ?? DEFAULT_CANCEL_HOURS;
}

export function useAttendees(trainingId: string) {
  return useQuery({
    queryKey: keys.attendees(trainingId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('training_attendees', {
        p_training_id: trainingId,
      });
      if (error) throw error;
      return data as Attendee[];
    },
  });
}

/** После записи или отмены обновляем ленту, «Мои записи» и расписание тренера. */
function useInvalidateBookings() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['feed'] }),
      client.invalidateQueries({ queryKey: ['bookings'] }),
      client.invalidateQueries({ queryKey: ['trainings'] }),
    ]);
}

export function useBookTraining() {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: async (trainingId: string) => {
      const { data, error } = await supabase.rpc('book_training', {
        p_training_id: trainingId,
      });
      if (error) throw error;
      return data;
    },
    // Даже при ошибке (места кончились, тренировку отменили) данные на экране устарели.
    onSettled: invalidate,
  });
}

export function useCancelBooking() {
  const invalidate = useInvalidateBookings();
  return useMutation({
    mutationFn: async (bookingId: string) => {
      const { data, error } = await supabase.rpc('cancel_booking', {
        p_booking_id: bookingId,
      });
      if (error) throw error;
      return data;
    },
    onSettled: invalidate,
  });
}

/** Тренер отмечает «пришел / не пришел». */
export function useMarkAttendance(trainingId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ bookingId, attended }: { bookingId: string; attended: boolean }) => {
      const { data, error } = await supabase.rpc('mark_attendance', { p_booking_id: bookingId, p_attended: attended });
      if (error) throw error;
      return data;
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.attendees(trainingId) }),
        client.invalidateQueries({ queryKey: ['trainings'] }),
      ]),
  });
}
