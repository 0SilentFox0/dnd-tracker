'use client';

import { useTranslations } from 'next-intl';
import { Lock, Phone } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { useCall } from '@/lib/hooks/call';
import { PLAN_UPSELL_EVENT } from '@/lib/utils/billing/upsell';

const PILL =
    'hud-surface inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-line)]';

export function CallJoinPill({ isDM }: { isDM: boolean }) {
    const t = useTranslations('call');

    const { availability, status, join } = useCall();

    if (status !== 'idle')
        return (
            <span className={PILL} role="status">
                <Phone className="size-4" aria-hidden />
                {t('joining')}
            </span>
        );

    if (availability?.voice)
        return (
            <HudButton className={PILL} onClick={() => join()}>
                <Phone className="size-4" aria-hidden />
                {t('join')}
            </HudButton>
        );

    if (!isDM) return null;

    return (
        <HudButton
            className={PILL}
            onClick={() =>
                window.dispatchEvent(
                    new CustomEvent(PLAN_UPSELL_EVENT, {
                        detail: t('voiceLocked.dm'),
                    })
                )
            }
        >
            <Lock className="size-4" aria-hidden />
            {t('join')}
        </HudButton>
    );
}
