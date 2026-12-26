'use client';

import { memo, useMemo, useRef, useState } from 'react';

import type { ArtPreviewState } from '../battle-map-types';
import { StampFrame } from './StampFrame';
import { svgPoint } from './svg-point';

import { stampDef } from '@/lib/constants/map-art/stamps';
import { useStampInput, useStampSelection } from '@/lib/hooks/battle-maps';
import { gridOf, mapSize, unitOf } from '@/lib/utils/battle/grid';
import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { cellPolygon } from '@/lib/utils/battle/grid/layout';
import { stampCells } from '@/lib/utils/battle/map-art/stamps/cells';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MapArtStamp } from '@/types/maps/battle-map';

interface Props {
    stamps: MapArtStamp[];
    map: BattleMapConfig;
    editing: NonNullable<ArtPreviewState['stamps']>;
    wasDragged?: () => boolean;
}

export const ArtStampsLayer = memo(function ArtStampsLayer({
    stamps,
    map,
    editing,
    wasDragged,
}: Props) {
    const { mode, api } = editing;

    const grid = gridOf(map);

    const size = mapSize(map, grid);

    const sel = useStampSelection({ stamps, api });

    const rectRef = useRef<SVGRectElement>(null);

    const [hover, setHover] = useState<{ x: number; y: number } | null>(null);

    const selectMode = mode === 'stamp-select';

    const selected = stamps.find((s) => s.id === api.selectedId);

    useStampInput({
        surfaceRef: rectRef,
        selectMode,
        selectedId: api.selectedId,
        selection: sel,
    });

    const blocking = useMemo(
        () =>
            stampCells(
                api.showAllBlocking ? stamps : selected ? [selected] : [],
                map
            ).blocked,
        [api.showAllBlocking, stamps, selected, map]
    );

    const ghostDef = !selectMode && api.asset ? stampDef(api.asset) : undefined;

    return (
        <g data-art-stamps="">
            {[...blocking].map((k) => (
                <polygon
                    key={k}
                    points={cellPolygon(parseCellKey(k), grid)}
                    fill="rgba(220,38,38,0.35)"
                    stroke="rgba(220,38,38,0.8)"
                    strokeWidth={2}
                    pointerEvents="none"
                />
            ))}
            <rect
                ref={rectRef}
                data-art-stamps-surface={mode}
                x={0}
                y={0}
                width={size.width}
                height={size.height}
                fill="transparent"
                style={{
                    cursor: selectMode ? 'default' : 'copy',
                    touchAction: 'none',
                }}
                onPointerMove={(e) => {
                    const at = svgPoint(e);

                    if (!at) return;

                    if (selectMode) sel.onPointerMove(at);
                    else setHover(at);
                }}
                onPointerLeave={() => setHover(null)}
                onPointerDown={(e) => {
                    if (!selectMode) return;

                    const at = svgPoint(e);

                    if (!at) return;

                    e.currentTarget.setPointerCapture?.(e.pointerId);

                    if (sel.onPointerDown(at)) e.stopPropagation();
                }}
                onPointerUp={(e) => {
                    if (!selectMode) return;

                    e.currentTarget.releasePointerCapture?.(e.pointerId);
                    sel.onPointerUp();
                }}
                onClick={(e) => {
                    if (selectMode || wasDragged?.()) return;

                    const at = svgPoint(e);

                    if (at) api.place(at);
                }}
            />
            {ghostDef && hover && (
                <image
                    data-art-stamp-ghost=""
                    href={ghostDef.file}
                    x={-unitOf(ghostDef.cols) / 2}
                    y={-unitOf(ghostDef.rows) / 2}
                    width={unitOf(ghostDef.cols)}
                    height={unitOf(ghostDef.rows)}
                    opacity={0.6}
                    pointerEvents="none"
                    transform={`translate(${hover.x} ${hover.y}) rotate(${api.ghost.rot})${
                        api.ghost.flip ? ' scale(-1 1)' : ''
                    }`}
                />
            )}
            {selectMode && selected && (
                <StampFrame stamp={selected} selection={sel} />
            )}
        </g>
    );
});
