import type { WorldMapViewProps } from './types';

import type { Polygon, WorldMarker } from '@/types/campaign/world';

type VertexEdit = {
    zone: WorldMarker & { polygon: Polygon };
    skip?: Polygon | null;
    onPreview(polygon: Polygon | null): void;
    onChange(markerId: string, polygon: Polygon): void;
};

export function buildVertexEdit({
    zone,
    markers,
    onChange,
    setPreview,
}: {
    zone?: WorldMarker;
    markers: WorldMarker[];
    onChange: NonNullable<WorldMapViewProps['handlers']>['onVertexChange'];
    setPreview(preview: { id: string; polygon: Polygon } | null): void;
}): VertexEdit | undefined {
    const { polygon } = zone ?? {};

    if (!zone || !polygon || !onChange) return undefined;

    return {
        zone: { ...zone, polygon },
        skip: markers.find((m) => m.id === zone.id)?.polygon,
        onPreview: (next) =>
            setPreview(next ? { id: zone.id, polygon: next } : null),
        onChange,
    };
}
