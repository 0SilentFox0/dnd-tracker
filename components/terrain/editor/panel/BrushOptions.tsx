'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Slider } from '@/components/ui/slider';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import type { TerrainBrush } from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { StampType, TerrainStyle } from '@/types/maps/terrain';

interface BrushOptionsProps {
    brush: TerrainBrush;
    maxSize: number;
    onChange(patch: Partial<TerrainBrush>): void;
    stamp?: { style: TerrainStyle; type: StampType; types?: readonly string[]; onType(type: StampType): void };
}

export function BrushOptions({ brush, maxSize, onChange, stamp }: BrushOptionsProps) {
    const t = useTranslations('terrain.brush');

    const id = useId();

    const tStamps = useTranslator('terrain');

    const row = (
        key: 'size' | 'softness' | 'density',
        range: { min: number; max: number; step: number }
    ) => (
        <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-${key}`} className="hud-label">
                {t(key)}
            </Label>
            <Slider
                id={`${id}-${key}`}
                value={brush[key]}
                {...range}
                onValueChange={(value) => onChange({ [key]: value })}
            />
        </div>
    );

    return (
        <div className="flex flex-col gap-3">
            {stamp && (
                <SelectField
                    aria-label={t('stampType')}
                    value={stamp.type}
                    onValueChange={stamp.onType}
                    options={Object.keys(STAMP_CATALOG[stamp.style])
                        .filter((type) => !stamp.types || stamp.types.includes(type))
                        .map((type) => ({
                        value: type,
                        label: tStamps(`stamps.${type}`),
                    }))}
                />
            )}
            {row('size', { min: 1, max: maxSize, step: 1 })}
            {!stamp && row('softness', { min: 0, max: 1, step: 0.05 })}
            {stamp && row('density', { min: 0, max: 1, step: 0.05 })}
            {stamp && <p className="text-xs text-hud-muted">{t('densityHint')}</p>}
        </div>
    );
}
