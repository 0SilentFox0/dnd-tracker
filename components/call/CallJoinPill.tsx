'use client';

import { useTranslations } from 'next-intl';
import { Lock, Phone } from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud';
import { useCall } from '@/lib/hooks/call';
import { PLAN_UPSELL_EVENT } from '@/lib/utils/billing/upsell';

const SKIN =
    'hud-surface bg-hud-panel rounded-full text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-line)]';

const PILL = `${SKIN} inline-flex h-10 items-center gap-2 px-4 text-sm`;

const ICON = `${SKIN} inline-flex size-10 items-center justify-center`;

/** `compact` = icon only, the words move into its label and tooltip */
export function CallJoinPill({
    isDM,
    compact = false,
}: {
    isDM: boolean;
    compact?: boolean;
}) {
    const t = useTranslations('call');

    const { availability, status, join } = useCall();

    if (status !== 'idle')
        return (
            <span className={compact ? ICON : PILL} role="status">
                <Phone className="size-4" aria-hidden />
                <span className={compact ? 'sr-only' : undefined}>
                    {t('joining')}
                </span>
            </span>
        );

    const locked = !availability?.voice;

    if (locked && !isDM) return null;

    const Icon = locked ? Lock : Phone;

    const press = () => {
        if (!locked) return void join();

        window.dispatchEvent(
            new CustomEvent(PLAN_UPSELL_EVENT, {
                detail: t('voiceLocked.dm'),
            })
        );
    };

    if (compact)
        return (
            <HudIconButton
                size="md"
                className={ICON}
                aria-label={t('join')}
                onClick={press}
            >
                <Icon className="size-4" aria-hidden />
            </HudIconButton>
        );

    return (
        <HudButton className={PILL} onClick={press}>
            <Icon className="size-4" aria-hidden />
            {t('join')}
        </HudButton>
    );
}
