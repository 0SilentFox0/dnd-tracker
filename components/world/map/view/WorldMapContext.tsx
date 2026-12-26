'use client';

import { createContext, useContext } from 'react';

import { MAX_SIZES_ZOOM } from './constants';

import type { WorldMapGeometry, WorldTool } from '@/lib/hooks/world';
import type { MapPoint, Polygon, WorldMapDetail } from '@/types/campaign/world';

export interface WorldMapLayout {
    map: WorldMapDetail['map'];
    box: { left: number; top: number; width: number; height: number };
    crop?: { x: number; y: number };
    zoom: number;
    offset: { x: number; y: number };
    sizes: string;
    layerStyle: { transform: string; transformOrigin: string };
    mode?: 'party' | 'own';
    compact: boolean;
    tool: WorldTool;
    pointAt(clientX: number, clientY: number): MapPoint;
    insideMapAt(clientX: number, clientY: number): MapPoint | null;
    snappedAt(
        clientX: number,
        clientY: number,
        alt: boolean,
        skip?: Polygon | null
    ): MapPoint;
    focusOn(x: number, y: number, zoom?: number): void;
}

const WorldMapContext = createContext<WorldMapLayout | null>(null);

export const WorldMapProvider = WorldMapContext.Provider;

export function useWorldMapLayout(): WorldMapLayout {
    const ctx = useContext(WorldMapContext);

    if (!ctx) throw new Error('useWorldMapLayout outside WorldMapProvider');

    return ctx;
}

export function buildMapLayout({
    map,
    geometry,
    mode,
    compact,
    tool,
}: {
    map: WorldMapLayout['map'];
    geometry: WorldMapGeometry;
    mode?: 'party' | 'own';
    compact: boolean;
    tool: WorldTool;
}): WorldMapLayout {
    const { box, crop, viewport } = geometry;

    const { zoom, offset } = viewport;

    return {
        map,
        box,
        crop,
        zoom,
        offset,
        sizes: `${Math.round(box.width * Math.min(zoom, MAX_SIZES_ZOOM))}px`,
        layerStyle: {
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
        },
        mode,
        compact,
        tool,
        pointAt: geometry.pointAt,
        insideMapAt: geometry.insideMapAt,
        snappedAt: geometry.snappedAt,
        focusOn: viewport.focusOn,
    };
}
