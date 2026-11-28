'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Minus, Plus } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import type { BattleParticipant } from '@/types/battle';

interface HpInlineProps {
    participant: BattleParticipant;
    pending: boolean;
    onApply(newHp: number): void;
}

export function HpInline({ participant, pending, onApply }: HpInlineProps) {
    const t = useTranslations('battleDm.row');

    const { currentHp, maxHp } = participant.combatStats;

    const seed = `${participant.basicInfo.id}:${currentHp}`;

    const [state, setState] = useState({ seed, value: currentHp });

    if (state.seed !== seed) setState({ seed, value: currentHp });

    const { value } = state;

    const setValue = (n: number) => setState({ seed, value: n });

    const clamp = (n: number) => Math.max(0, Math.min(maxHp, n));

    return (
        <div className="flex items-center gap-1">
            <HudIconButton
                type="button"
                aria-label={t('hpMinus')}
                onClick={() => setValue(clamp(value - 1))}
            >
                <Minus className="size-4" />
            </HudIconButton>
            <BoundedNumberInput
                aria-label={t('hpField')}
                className="h-8 w-16 text-center"
                value={value}
                min={0}
                max={maxHp}
                onCommit={setValue}
            />
            <HudIconButton
                type="button"
                aria-label={t('hpPlus')}
                onClick={() => setValue(clamp(value + 1))}
            >
                <Plus className="size-4" />
            </HudIconButton>
            <span className="text-xs text-[var(--hud-muted)]">/ {maxHp}</span>
            <HudIconButton
                type="button"
                tone="muted"
                aria-label={t('hpApply')}
                disabled={pending || value === currentHp}
                onClick={() => onApply(clamp(value))}
            >
                <Check className="size-4" />
            </HudIconButton>
        </div>
    );
}
