'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { BattleParticipant } from '@/types/battle';

/** A number shows once it is not zero, or always for a scale kept between battles */
export function ScaleBadges({
    participant,
    scales,
    states = participant.battleData.scales,
    className,
}: {
    participant: BattleParticipant;
    scales: readonly Scale[];
    /** The effective numbers; the stored ones without it */
    states?: BattleParticipant['battleData']['scales'];
    className?: string;
}) {
    const t = useTranslations('battle.scales');

    const text = useText();

    const shown = scales.flatMap((scale) => {
        const state = states?.[scale.id];

        return scale.enabled &&
            state &&
            (state.value !== 0 || scale.keep === 'always')
            ? [{ scale, state }]
            : [];
    });

    if (shown.length === 0) return null;

    return (
        <div className={cn('flex flex-wrap gap-1', className)}>
            {shown.map(({ scale, state }) => (
                <HudPill
                    key={scale.id}
                    icon={
                        <span
                            aria-hidden
                            className="size-2 rounded-full"
                            style={{ backgroundColor: scale.color }}
                        />
                    }
                >
                    {t('badge', {
                        name: text(scaleLabel(scale)),
                        value: state.value,
                    })}
                </HudPill>
            ))}
        </div>
    );
}
