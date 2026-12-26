'use client';

import { useTranslations } from 'next-intl';

import { StepperInline } from './StepperInline';

import { useText } from '@/lib/i18n/react/use-text';
import type { HpLabel } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

interface HpInlineProps {
    participant: BattleParticipant;
    pending: boolean;
    onApply(newHp: number): void;
    hpLabel: HpLabel;
}

export function HpInline({
    participant,
    pending,
    onApply,
    hpLabel,
}: HpInlineProps) {
    const t = useTranslations('battleDm.row');

    const text = useText();

    const { currentHp, maxHp } = participant.combatStats;

    return (
        <StepperInline
            owner={participant.basicInfo.id}
            current={currentHp}
            min={0}
            max={maxHp}
            labels={{
                input: text(hpLabel.chip),
                less: text(hpLabel.edit.less),
                more: text(hpLabel.edit.more),
                apply: t('hpApply'),
            }}
            pending={pending}
            onApply={onApply}
        />
    );
}
