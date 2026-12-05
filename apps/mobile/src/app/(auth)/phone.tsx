import { formatNational, isValidUzPhone, toE164 } from '@repo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { Button, Screen, Text, TextField } from '@/ui';

export default function PhoneScreen() {
  const { t } = useTranslation();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const valid = isValidUzPhone(phone);

  async function sendCode() {
    if (!valid) {
      setError(t('phone.invalid'));
      return;
    }
    setLoading(true);
    setError(null);
    const e164 = toE164(phone);
    const { error: authError } = await supabase.auth.signInWithOtp({ phone: e164 });
    setLoading(false);
    if (authError) {
      setError(errorText(authError));
      return;
    }
    router.push({ pathname: '/verify', params: { phone: e164 } });
  }

  return (
    <Screen
      footer={<Button title={t('phone.send')} onPress={sendCode} loading={loading} disabled={!valid} />}>
      <Text variant="title">{t('phone.title')}</Text>
      <Text variant="muted">{t('phone.subtitle')}</Text>
      <TextField
        label={t('phone.label')}
        prefix="+998"
        value={phone}
        onChangeText={(value) => {
          setPhone(formatNational(value));
          setError(null);
        }}
        placeholder="90 123 45 67"
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        autoFocus
        maxLength={12}
        error={error}
        onSubmitEditing={sendCode}
      />
    </Screen>
  );
}
