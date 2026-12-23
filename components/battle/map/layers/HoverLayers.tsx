'use client';

import { memo } from 'react';

import { MapPathPreview } from '../grid/MapPathPreview';
import { RangedHint } from '../tokens/RangedHint';
import type { PlacedToken } from '../tokens/useMapStageTokens';
import { TemplateLayer } from './MapLayers';

import { type BattleMapLiveView, useMapHover } from '@/lib/hooks/battle';
import { isFallen } from '@/lib/utils/battle/grid';
import type { GridKind } from '@/types/battle-grid';

interface Props {
    grid: GridKind;
    view?: BattleMapLiveView;
}

export const HoverTemplate = memo(function HoverTemplate({
    grid,
    view,
}: Props) {
    const area = useMapHover(view?.hover, (h) => h.preview) ?? view;

    return (
        <TemplateLayer
            grid={grid}
            marks={area?.marks}
            aim={area?.aim}
            pulseFrom={area?.pulseFrom}
        />
    );
});

export const HoverPath = memo(function HoverPath({
    grid,
    view,
    placed,
}: Props & { placed: PlacedToken[] }) {
    const path =
        useMapHover(view?.hover, (h) => h.pathPreview) ?? view?.pathPreview;

    const trajectory =
        useMapHover(view?.hover, (h) => h.trajectory) ?? view?.trajectory;

    const from =
        trajectory?.kind === 'ranged'
            ? placed.find(
                  ({ p }) =>
                      p.basicInfo.id === trajectory.fromId && !isFallen(p)
              )
            : undefined;

    return (
        <>
            <MapPathPreview grid={grid} preview={path} />
            {from && trajectory && (
                <RangedHint
                    grid={grid}
                    from={from.box}
                    trajectory={trajectory}
                />
            )}
        </>
    );
});
