'use client';

import type { ReactNode } from 'react';

import { LayerImageRect } from '../LayerImageRect';
import { WorldEnemies } from '../WorldEnemies';
import { WorldHeroes } from '../WorldHeroes';
import { WorldPins } from '../WorldPins';
import { WorldTrails, type WorldTrailsProps } from '../WorldTrails';
import type { WorldMapViewProps } from './types';
import { useWorldMapLayout } from './WorldMapContext';

import type {
    MapPoint,
    WorldMarker,
    WorldViewLayer,
} from '@/types/campaign/world';

type Handlers = NonNullable<WorldMapViewProps['handlers']>;

interface MapTopLayerProps {
    pins: {
        markers: WorldMarker[];
        selectedId?: string | null;
        hoveredZone: string | null;
        fogless: boolean;
        drag: {
            current: { id: string; point: MapPoint } | null;
            onMove(id: string, x: number, y: number): void;
            onEnd(id: string, x: number, y: number): void;
            onCancel(): void;
        };
        capture: {
            onPointerDownCapture(): void;
            onPointerUpCapture(): void;
        };
        handlers: Handlers;
    };
    units: NonNullable<WorldMapViewProps['units']>;
    trails?: Omit<WorldTrailsProps, 'zoom'>;
    layerEdit?: {
        layer: WorldViewLayer;
        onRectChange: NonNullable<
            NonNullable<WorldMapViewProps['layers']>['edit']
        >['onRectChange'];
    };
    overlay?: ReactNode;
}

export function MapTopLayer({
    pins,
    units,
    trails,
    layerEdit,
    overlay,
}: MapTopLayerProps) {
    const {
        box,
        zoom,
        layerStyle,
        tool,
        mode,
        compact,
        pointAt,
        insideMapAt,
        focusOn,
    } = useWorldMapLayout();

    const { heroes, enemies, dragHeroes } = units;

    const { handlers } = pins;

    return (
        <div className="atlas-top-layer absolute inset-0" style={layerStyle}>
            {layerEdit ? (
                <LayerImageRect
                    key={layerEdit.layer.id}
                    layer={layerEdit.layer}
                    zoom={zoom}
                    toPoint={pointAt}
                    onChange={layerEdit.onRectChange}
                />
            ) : null}
            {trails ? (
                <WorldTrails
                    {...trails}
                    zoom={zoom}
                    interactive={tool === 'select' || tool === 'move'}
                />
            ) : null}
            <div className="contents" {...pins.capture}>
                <WorldPins
                    markers={pins.markers}
                    zoom={zoom}
                    screen={{
                        box: { width: box.width, height: box.height },
                        compact,
                        touchTargets: !!mode && compact,
                        cluster: tool !== 'point' && tool !== 'entry',
                    }}
                    labels={{
                        hoveredId: pins.hoveredZone,
                        fogless: pins.fogless,
                    }}
                    selectedId={pins.selectedId}
                    drag={pins.drag}
                    handlers={{
                        ...handlers,
                        onClusterZoom: (p, z) => focusOn(p.x, p.y, z),
                    }}
                />
                {enemies ? (
                    <WorldEnemies
                        enemies={enemies}
                        zoom={zoom}
                        selectedId={pins.selectedId}
                        toPoint={insideMapAt}
                        handlers={handlers}
                    />
                ) : null}
            </div>
            {heroes?.length ? (
                <WorldHeroes
                    heroes={heroes}
                    party={mode}
                    touchTargets={!!mode && compact}
                    zoom={zoom}
                    box={box}
                    onHeroClick={handlers.onHeroClick}
                    drag={
                        dragHeroes
                            ? { ...dragHeroes, toPoint: insideMapAt }
                            : undefined
                    }
                />
            ) : null}
            {overlay}
        </div>
    );
}
