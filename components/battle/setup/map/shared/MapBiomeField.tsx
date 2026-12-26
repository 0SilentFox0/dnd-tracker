'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { MAP_BIOMES, type MapBiome } from '@/lib/constants/battle/map-biomes';

export function MapBiomeField({
    value,
    onChange,
}: {
    value: MapBiome | undefined;
    onChange: (biome: MapBiome | undefined) => void;
}) {
    const t = useTranslations('maps.biome');

    return (
        <div className="space-y-2">
            <Label htmlFor="map-biome">{t('label')}</Label>
            <SelectField
                id="map-biome"
                value={value ?? ''}
                allowNone
                noneLabel={t('none')}
                options={MAP_BIOMES.map((b) => ({ value: b, label: t(b) }))}
                onValueChange={(v) => onChange(v ? (v as MapBiome) : undefined)}
            />
            <p className="text-xs text-hud-muted">{t('hint')}</p>
        </div>
    );
}
