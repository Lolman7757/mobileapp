import { formatPhone } from '@repo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorText } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { Button, Screen, Text, TextField } from '@/ui';

const RESEND_SECONDS = 60;
const CODE_LENGTH = 6;

export default function VerifyScreen() {
  const { t } = useTranslation();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  async function verify(token: string) {
    if (token.length !== CODE_LENGTH || loading) return;
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
    setLoading(false);
    if (authError) {
      setError(errorText(authError));
      setCode('');
    }
    // При успехе корневой навигатор сам переключит экран (онбординг или главная).
  }

  async function resend() {
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({ phone });
    if (authError) setError(errorText(authError));
    else setSecondsLeft(RESEND_SECONDS);
  }

  return (
    <Screen
      footer={
        <>
          <Button
            title={t('verify.submit')}
            onPress={() => verify(code)}
            loading={loading}
            disabled={code.length !== CODE_LENGTH}
          />
          <Button
            variant="ghost"
            title={secondsLeft > 0 ? t('verify.resendIn', { seconds: secondsLeft }) : t('verify.resend')}
            onPress={resend}
            disabled={secondsLeft > 0}
          />
        </>
      }>
      <Text variant="title">{t('verify.title')}</Text>
      <Text variant="muted">{t('verify.subtitle', { phone: formatPhone(phone) })}</Text>
      <TextField
        label={t('verify.label')}
        value={code}
        onChangeText={(value) => {
          const digits = value.replace(/\D/g, '').slice(0, CODE_LENGTH);
          setCode(digits);
          setError(null);
          if (digits.length === CODE_LENGTH) verify(digits);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus
        maxLength={CODE_LENGTH}
        placeholder="••••••"
        error={error}
      />
      <Button variant="ghost" title={t('verify.changeNumber')} onPress={() => router.back()} />
    </Screen>
  );
}
