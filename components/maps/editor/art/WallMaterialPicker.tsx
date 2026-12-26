'use client';

import { HudToggleChip } from '@/components/hud';
import { WALL_MATERIALS } from '@/lib/constants/map-art/materials';
import { useTranslator } from '@/lib/i18n/react/use-translator';

export function WallMaterialPicker({
    selected,
    onSelect,
}: {
    selected: string;
    onSelect: (id: string) => void;
}) {
    const t = useTranslator('maps');

    return (
        <div className="flex flex-wrap gap-1.5">
            {WALL_MATERIALS.map(({ id }) => (
                <HudToggleChip
                    key={id}
                    active={selected === id}
                    onClick={() => onSelect(id)}
                >
                    {t(`editor.art.wallMaterial.${id}`)}
                </HudToggleChip>
            ))}
        </div>
    );
}
