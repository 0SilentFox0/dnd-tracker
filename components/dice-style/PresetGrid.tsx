'use client';

import { useTranslations } from 'next-intl';

import { PresetSwatch } from './PresetSwatch';

import { HudButton } from '@/components/hud';
import { DICE_PRESETS } from '@/lib/constants/dice-style';
import { cn } from '@/lib/utils';
import type { DicePresetId } from '@/types/dice-style';

const PRESET_IDS = Object.keys(DICE_PRESETS) as DicePresetId[];

const CARD =
    'ds-interactive flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-hud-line p-3 text-center text-hud-muted';

const CARD_ACTIVE = 'border-hud-accent text-hud-accent-fg';

export function PresetGrid({
    value,
    onPick,
}: {
    value: DicePresetId | null;
    onPick: (id: DicePresetId) => void;
}) {
    const t = useTranslations('diceStyle');

    return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRESET_IDS.map((id) => (
                <HudButton
                    key={id}
                    type="button"
                    aria-pressed={value === id}
                    onClick={() => onPick(id)}
                    className={cn(CARD, value === id && CARD_ACTIVE)}
                >
                    <PresetSwatch preset={id} />
                    <span className="text-sm font-semibold">
                        {t(`presets.${id}`)}
                    </span>
                    <span className="text-xs text-hud-faint">
                        {t(`material.${DICE_PRESETS[id].material}`)}
                    </span>
                </HudButton>
            ))}
            <HudButton
                type="button"
                aria-pressed={value === null}
                className={cn(
                    CARD,
                    'cursor-default justify-center border-dashed',
                    value === null && CARD_ACTIVE
                )}
            >
                <span className="text-sm font-semibold">
                    {t('presets.custom')}
                </span>
            </HudButton>
        </div>
    );
}
