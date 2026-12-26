'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import { DICE_MATERIALS } from '@/lib/constants/media/dice-style';
import type { DiceMaterial } from '@/types/media/dice-style';

export function MaterialPicker({
    value,
    onChange,
}: {
    value: DiceMaterial;
    onChange: (material: DiceMaterial) => void;
}) {
    const t = useTranslations('diceStyle.material');

    return (
        <HudSegmented
            id="dice-material"
            label={t('label')}
            value={value}
            onValueChange={onChange}
            options={DICE_MATERIALS.map((m) => ({ value: m, label: t(m) }))}
            classNames={{
                root: 'grid grid-cols-2 gap-y-1 rounded-lg border border-hud-line bg-hud-inset p-1 sm:grid-cols-4',
                item: 'hud-sc h-12 justify-center rounded-lg border-y-0 border-r-0 border-l border-hud-line bg-transparent text-base shadow-none odd:border-l-0 sm:odd:border-l sm:nth-[4n+1]:border-l-0 aria-checked:border-transparent aria-checked:bg-gradient-to-b aria-checked:from-hud-accent-fg aria-checked:to-hud-accent-2 aria-checked:text-hud-accent-ink',
            }}
        />
    );
}
