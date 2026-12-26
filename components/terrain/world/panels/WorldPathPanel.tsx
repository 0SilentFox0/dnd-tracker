'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/panel/SwatchTile';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import { type PathKind, type RoadStyle, type TerrainEditorApi, useWorldSwatches } from '@/lib/hooks/terrain';
import type { WorldSwatchId } from '@/lib/utils/canvas/terrain/world/swatches';
import { pathWidthRange } from '@/lib/utils/terrain/paths/smooth';

const ROAD_STYLES: RoadStyle[] = ['tract', 'trail'];

const PATH_IDS: readonly WorldSwatchId[] = ['road-tract', 'road-trail', 'river'];

interface WorldPathPanelProps {
    api: TerrainEditorApi;
    widthOf(kind: PathKind, size: { w: number; h: number }): number;
    onChange(kind: PathKind, width: number): void;
    roadStyle: RoadStyle;
    onRoadStyle(style: RoadStyle): void;
}

export function WorldPathPanel({ api, widthOf, onChange, roadStyle, onRoadStyle }: WorldPathPanelProps) {
    const t = useTranslations('terrain.world.path');

    const id = useId();

    const swatches = useWorldSwatches(PATH_IDS, api.scene.style, worldScaleOf(api.scene), stampLookOf(api.scene));

    if (api.tool !== 'river' && api.tool !== 'road') return null;

    const kind: PathKind = api.tool;

    const range = pathWidthRange(kind, api.scene.size);

    return (
        <div className="flex flex-col gap-3">
            <SwatchGrid label={t('types.label')} cols={3}>
                {kind === 'road' ? (
                    ROAD_STYLES.map((key) => (
                        <SwatchTile
                            key={key}
                            label={t(`kind.${key}`)}
                            active={roadStyle === key}
                            onSelect={() => onRoadStyle(key)}
                            art={{ src: swatches.get(`road-${key}`), unoptimized: true }}
                        />
                    ))
                ) : (
                    <SwatchTile label={t('types.river')} active onSelect={() => {}} art={{ src: swatches.get('river'), unoptimized: true }} />
                )}
            </SwatchGrid>
            <div className="flex flex-col gap-1">
                <Label htmlFor={`${id}-width`} className="hud-label">
                    {t('width')}
                </Label>
                <Slider
                    id={`${id}-width`}
                    min={range.min}
                    max={range.max}
                    step={(range.max - range.min) / 100}
                    value={widthOf(kind, api.scene.size)}
                    onValueChange={(value) => onChange(kind, value)}
                />
            </div>
            <p className="text-xs text-hud-muted">{t('deleteHint')}</p>
        </div>
    );
}
