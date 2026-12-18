'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { HudChipTabs } from '@/components/hud/page';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { PathKind, RoadStyle, TerrainEditorApi } from '@/lib/hooks/terrain';
import { pathWidthRange } from '@/lib/utils/terrain/paths/smooth';

const ROAD_STYLES: RoadStyle[] = ['tract', 'trail'];

interface WorldPathPanelProps {
    api: TerrainEditorApi;
    widthOf(kind: PathKind, size: { w: number; h: number }, worldScale?: number): number;
    onChange(kind: PathKind, width: number): void;
    roadStyle: RoadStyle;
    onRoadStyle(style: RoadStyle): void;
}

export function WorldPathPanel({ api, widthOf, onChange, roadStyle, onRoadStyle }: WorldPathPanelProps) {
    const t = useTranslations('terrain.world.path');

    const id = useId();

    if (api.tool !== 'river' && api.tool !== 'road') return null;

    const kind: PathKind = api.tool;

    const scale = worldScaleOf(api.scene);

    const range = pathWidthRange(kind, api.scene.size, scale);

    return (
        <div className="flex flex-col gap-2">
            {kind === 'road' && (
                <HudChipTabs
                    ariaLabel={t('kind.label')}
                    items={ROAD_STYLES.map((key) => ({
                        key,
                        label: t(`kind.${key}`),
                        active: roadStyle === key,
                        onSelect: () => onRoadStyle(key),
                    }))}
                />
            )}
            <Label htmlFor={`${id}-width`} className="hud-label">
                {t('width')}
            </Label>
            <Slider
                id={`${id}-width`}
                min={range.min}
                max={range.max}
                step={(range.max - range.min) / 100}
                value={widthOf(kind, api.scene.size, scale)}
                onValueChange={(value) => onChange(kind, value)}
            />
            <p className="text-xs text-hud-muted">{t('deleteHint')}</p>
        </div>
    );
}
