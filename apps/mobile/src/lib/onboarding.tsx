import type { UserRole } from '@repo/shared';
import { createContext, use, useState, type PropsWithChildren } from 'react';

import type { PickedImage } from '@/lib/upload';

// Черновик онбординга живет в памяти, пока пользователь проходит шаги.
export type OnboardingDraft = {
  role: Extract<UserRole, 'client' | 'coach'> | null;
  firstName: string;
  lastName: string;
  avatar: PickedImage | null;
};

type Ctx = { draft: OnboardingDraft; update: (patch: Partial<OnboardingDraft>) => void };

const OnboardingContext = createContext<Ctx | null>(null);

export function OnboardingProvider({ children }: PropsWithChildren) {
  const [draft, setDraft] = useState<OnboardingDraft>({
    role: null,
    firstName: '',
    lastName: '',
    avatar: null,
  });
  return (
    <OnboardingContext value={{ draft, update: (patch) => setDraft((d) => ({ ...d, ...patch })) }}>
      {children}
    </OnboardingContext>
  );
}

export function useOnboarding(): Ctx {
  const value = use(OnboardingContext);
  if (!value) throw new Error('useOnboarding нужно использовать внутри <OnboardingProvider>');
  return value;
}
