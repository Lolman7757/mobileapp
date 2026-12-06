import { tashkentToIso, type Training, type TrainingInput, type Venue, type VenueInput } from '@repo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type TrainingWithVenue = Training & { venue: Venue | null };

const keys = {
  venues: (coachId: string) => ['venues', coachId] as const,
  myTrainings: (coachId: string) => ['trainings', 'coach', coachId] as const,
  myPastTrainings: (coachId: string) => ['trainings', 'coach', coachId, 'past'] as const,
  training: (id: string) => ['trainings', 'one', id] as const,
};

export function useMyVenues(coachId: string) {
  return useQuery({
    queryKey: keys.venues(coachId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('venues')
        .select('*')
        .eq('coach_id', coachId)
        .eq('is_archived', false)
        .order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateVenue(coachId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: VenueInput) => {
      const { data, error } = await supabase.from('venues').insert(input).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: keys.venues(coachId) }),
  });
}

/** Тренировки тренера: предстоящие и начавшиеся за последние 3 часа. */
/** Правка места. Если на место уже записались, адрес и район не меняются (ошибка venue_has_bookings). */
export function useUpdateVenue(coachId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: VenueInput }) => {
      const { error } = await supabase.from('venues').update(input).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.venues(coachId) }),
        client.invalidateQueries({ queryKey: ['trainings'] }),
      ]),
  });
}

/** Убирает место из списка. Уже созданные тренировки на нем остаются. */
export function useArchiveVenue(coachId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('venues').update({ is_archived: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: keys.venues(coachId) }),
  });
}

export function useMyTrainings(coachId: string) {
  return useQuery({
    queryKey: keys.myTrainings(coachId),
    queryFn: async () => {
      const since = new Date(Date.now() - 3 * 3600_000).toISOString();
      const { data, error } = await supabase
        .from('trainings')
        .select('*, booked_count, venue:venues(*)')
        .eq('coach_id', coachId)
        .gte('starts_at', since)
        .order('starts_at');
      if (error) throw error;
      return data as TrainingWithVenue[];
    },
  });
}

/** Прошедшие тренировки тренера за 2 недели, новые сверху: для отметки посещаемости. */
export function useMyPastTrainings(coachId: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.myPastTrainings(coachId),
    enabled,
    queryFn: async () => {
      const now = Date.now();
      const { data, error } = await supabase
        .from('trainings')
        .select('*, booked_count, venue:venues(*)')
        .eq('coach_id', coachId)
        .lt('starts_at', new Date(now).toISOString())
        .gte('starts_at', new Date(now - 14 * 86400_000).toISOString())
        .order('starts_at', { ascending: false });
      if (error) throw error;
      return data as TrainingWithVenue[];
    },
  });
}

export function useTraining(id: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: keys.training(id),
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trainings')
        .select('*, booked_count, venue:venues(*)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as TrainingWithVenue;
    },
  });
}

function rpcArgs(input: TrainingInput) {
  return {
    p_venue_id: input.venueId,
    p_title: input.title,
    p_type: input.type,
    p_level: input.level,
    p_age_group: input.ageGroup,
    p_age_min: input.ageMin,
    p_age_max: input.ageMax,
    p_starts_at: tashkentToIso(input.date, input.time),
    p_duration_min: input.durationMin,
    p_capacity: input.capacity,
    p_price_uzs: input.priceUzs,
    p_description: input.description,
  };
}

function useInvalidateTrainings() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ['trainings'] });
}

export function useCreateTraining() {
  const invalidate = useInvalidateTrainings();
  return useMutation({
    mutationFn: async (input: TrainingInput) => {
      const { data, error } = await supabase.rpc('create_training', {
        ...rpcArgs(input),
        p_repeat_weeks: input.repeatWeeks,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useUpdateTraining(id: string) {
  const invalidate = useInvalidateTrainings();
  return useMutation({
    mutationFn: async (input: TrainingInput) => {
      const { data, error } = await supabase.rpc('update_training', {
        p_id: id,
        ...rpcArgs(input),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useCancelTraining(id: string) {
  const invalidate = useInvalidateTrainings();
  return useMutation({
    mutationFn: async ({ reason, wholeSeries }: { reason: string; wholeSeries: boolean }) => {
      const { data, error } = await supabase.rpc('cancel_training', {
        p_id: id,
        p_reason: reason,
        p_whole_series: wholeSeries,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}
