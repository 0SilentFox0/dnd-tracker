'use client';

import { useTranslations } from 'next-intl';

import { useMapTools } from '@/components/battle/map/panels/MapToolsContext';
import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

/** The fog switches of the grid: over the map they would sit under a block */
export function FogViewRows() {
    const tFog = useTranslations('battle.map.fog');

    const inGrid = !!useHudSlot();

    const fog = useMapTools()?.fogView;

    if (!inGrid) return null;

    const rows = [
        { label: tFog('remember'), value: fog?.remember },
        { label: tFog('shareAllies'), value: fog?.share },
    ];

    return rows.map(
        ({ label, value }) =>
            value && (
                <Label
                    key={label}
                    variant="plain"
                    className="flex min-h-10 items-center gap-2 px-2 text-hud-text"
                >
                    <Checkbox
                        checked={value.on}
                        onCheckedChange={(on) => value.set(on === true)}
                    />
                    {label}
                </Label>
            )
    );
}
