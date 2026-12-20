import type { WorldMapSummary } from '@/types/world';

/** The parent map when the viewer knows it; maps the viewer cannot see are never in `maps`. */
export const parentMapOf = (
    map: Pick<WorldMapSummary, 'parentMapId'> | null | undefined,
    maps: readonly WorldMapSummary[]
): WorldMapSummary | undefined =>
    map?.parentMapId ? maps.find((m) => m.id === map.parentMapId) : undefined;
