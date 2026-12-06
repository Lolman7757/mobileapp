import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { supabase } from '@/lib/supabase';

import { Button } from './Button';

/** Telegram поддержки из app_settings.support_telegram. Пустое значение — кнопки нет. */
function useSupportTelegram(): string | null {
  const { data } = useQuery({
    queryKey: ['settings', 'support_telegram'],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'support_telegram')
        .maybeSingle();
      if (error) throw error;
      return typeof data?.value === 'string' ? data.value.replace(/^@/, '').trim() : '';
    },
  });
  return data ? data : null;
}

export function SupportButton({ variant = 'ghost' }: { variant?: 'secondary' | 'ghost' }) {
  const { t } = useTranslation();
  const telegram = useSupportTelegram();
  if (!telegram) return null;
  return (
    <Button
      variant={variant}
      title={t('support.button')}
      onPress={() => Linking.openURL(`https://t.me/${encodeURIComponent(telegram)}`)}
    />
  );
}
