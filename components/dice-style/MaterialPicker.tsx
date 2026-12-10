'use client';

import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud';
import { DICE_MATERIALS } from '@/lib/constants/dice-style';
import type { DiceMaterial } from '@/types/dice-style';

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
            className="grid grid-cols-4 gap-1"
            itemClassName="justify-center"
        />
    );
}
