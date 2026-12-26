'use client';

import { useTranslations } from 'next-intl';

import { StepperInline } from './StepperInline';

import { useText } from '@/lib/i18n/react/use-text';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { BattleParticipant } from '@/types/battle';

/** The DM's hand edit of the participant's scales */
export function ScaleInline({
    participant,
    scales,
    pending,
    onApply,
}: {
    participant: BattleParticipant;
    scales: readonly Scale[];
    pending: boolean;
    onApply(scaleId: string, value: number): void;
}) {
    const t = useTranslations('battleDm.scales');

    const tb = useTranslations('battle.scales');

    const text = useText();

    const rows = Object.entries(participant.battleData.scales ?? {}).flatMap(
        ([id, state]) => {
            const scale = scales.find((s) => s.id === id);

            return scale && !scale.enabled
                ? []
                : [{ id, state, name: scale && text(scaleLabel(scale)) }];
        }
    );

    if (rows.length === 0) return null;

    return (
        <div role="group" aria-label={t('title')} className="space-y-1">
            {rows.map(({ id, state, name = tb('deleted') }) => (
                <div key={id} className="flex flex-wrap items-center gap-x-2">
                    <span className="min-w-0 flex-1 truncate text-sm text-hud-soft">
                        {name}
                    </span>
                    <StepperInline
                        owner={`${participant.basicInfo.id}:${id}`}
                        current={state.value}
                        min={state.min}
                        max={state.max}
                        labels={{
                            input: t('input', { name }),
                            less: t('decrease', { name }),
                            more: t('increase', { name }),
                            apply: `${t('apply')}: ${name}`,
                        }}
                        pending={pending}
                        onApply={(value) => onApply(id, value)}
                    />
                </div>
            ))}
        </div>
    );
}
