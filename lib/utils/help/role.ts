import type { OnboardingAudience, OnboardingRole } from '@/lib/onboarding/types';

export const isForRole = (
    doc: { audience: OnboardingAudience },
    role: OnboardingRole
) => doc.audience === role || doc.audience === 'all';
