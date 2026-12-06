import type { CoachProfile, Profile } from '@repo/shared';
import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { setLocale } from '@/lib/i18n';
import { unregisterPush } from '@/lib/push';
import { onForbidden, queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

type SessionState = {
  isLoading: boolean;
  /** Профиль не удалось загрузить (обычно нет сети). */
  loadError: boolean;
  session: Session | null;
  profile: Profile | null;
  coachProfile: CoachProfile | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession нужно использовать внутри <SessionProvider>');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(null);
  const [initializing, setInitializing] = useState(true);
  // Для какого пользователя загружен profile. Пока не совпадает с сессией, показываем загрузку,
  // чтобы существующий пользователь не увидел онбординг на долю секунды.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null);
      setCoachProfile(null);
      setLoadedFor(null);
      return;
    }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    setLoadError(Boolean(error));
    if (error) {
      setLoadedFor(userId);
      return;
    }
    setProfile(data);
    if (data?.role === 'coach') {
      const { data: coach } = await supabase
        .from('coach_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      setCoachProfile(coach);
    } else {
      setCoachProfile(null);
    }
    if (data) await setLocale(data.locale);
    setLoadedFor(userId);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      if (active) setInitializing(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // Запросы к Supabase внутри колбэка могут заблокировать клиент, поэтому откладываем.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        setTimeout(() => loadProfile(next?.user.id), 0);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  // Тихое обновление: админ мог заблокировать пользователя или одобрить анкету, пока приложение открыто.
  // Без экрана загрузки и без экрана ошибки: если сети нет, остаемся с прежними данными.
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    async function silentRefresh() {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).maybeSingle();
      if (error || !data) return;
      setProfile(data);
      if (data.role === 'coach') {
        const { data: coach, error: coachError } = await supabase
          .from('coach_profiles')
          .select('*')
          .eq('user_id', userId!)
          .maybeSingle();
        if (!coachError) setCoachProfile(coach);
      }
    }
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') silentRefresh();
    });
    // Сервер ответил «нет прав»: возможно, пользователя только что заблокировали.
    const unsubscribe = onForbidden(silentRefresh);
    return () => {
      appState.remove();
      unsubscribe();
    };
  }, [userId]);

  const refreshProfile = useCallback(
    () => loadProfile(session?.user.id),
    [loadProfile, session?.user.id],
  );

  const signOut = useCallback(async () => {
    // Пока сессия жива, отвязываем устройство, иначе push продолжат приходить этому пользователю.
    await unregisterPush().catch(() => {});
    await supabase.auth.signOut();
    // Данные прошлого пользователя не должны попасть к следующему.
    queryClient.clear();
  }, []);

  const isLoading = initializing || (session !== null && loadedFor !== session.user.id);

  return (
    <SessionContext value={{ isLoading, loadError, session, profile, coachProfile, refreshProfile, signOut }}>
      {children}
    </SessionContext>
  );
}
