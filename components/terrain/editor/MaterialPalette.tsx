'use client';

import { useTranslations } from 'next-intl';

import { SwatchGrid, SwatchTile } from './SwatchTile';

import { materialsFor } from '@/lib/constants/terrain';
import { useMaterialSwatches } from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { MaterialId, TerrainMode, TerrainStyle } from '@/types/terrain';

interface MaterialPaletteProps {
    mode: TerrainMode;
    style: TerrainStyle;
    value: MaterialId;
    used?: readonly MaterialId[];
    limit?: number;
    onChange(id: MaterialId): void;
}

export function MaterialPalette({
    mode,
    style,
    value,
    onChange,
    used = [],
    limit = Infinity,
}: MaterialPaletteProps) {
    const t = useTranslations('terrain');

    const tDynamic = useTranslator('terrain');

    const materials = materialsFor(mode);

    const swatches = useMaterialSwatches(
        materials.map((m) => m.id),
        style,
        mode
    );

    const full = used.length >= limit;

    return (
        <div className="flex flex-col gap-1.5">
            <SwatchGrid label={t('palette.materials')}>
                {materials.map((material) => {
                    const swatch = swatches.get(material.id);

                    const look = material.look[style];

                    return (
                        <SwatchTile
                            key={material.id}
                            label={tDynamic(`materials.${material.id}`)}
                            active={material.id === value}
                            disabled={full && !used.includes(material.id)}
                            onSelect={() => onChange(material.id)}
                            src={swatch ?? look.texture}
                            unoptimized={Boolean(swatch)}
                            color={look.palette[0]}
                        />
                    );
                })}
            </SwatchGrid>
            {full && (
                <p className="text-xs text-hud-muted">{t('palette.limit')}</p>
            )}
        </div>
    );
}
