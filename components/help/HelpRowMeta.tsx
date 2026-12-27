import { useTranslations } from 'next-intl';

import type { HelpArea, OnboardingAudience } from '@/lib/onboarding/types';

/** Articles for the DM and for the player can share a title */
export function HelpRowMeta({
    area,
    audience,
}: {
    area?: HelpArea;
    audience: OnboardingAudience;
}) {
    const t = useTranslations('common.helpSearch');

    return [
        area && t(`areas.${area}`),
        audience !== 'all' && t(`roles.${audience}`),
    ]
        .filter(Boolean)
        .join(' · ');
}
