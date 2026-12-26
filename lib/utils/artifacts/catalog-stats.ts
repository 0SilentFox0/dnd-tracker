import type { ArtifactListItem } from '@/types/content/artifacts';

export interface ArtifactCatalogStats {
    artifacts: number;
    sets: number;
    slots: number;
}

export function artifactCatalogStats(
    artifacts: Pick<ArtifactListItem, 'slot'>[],
    setCount: number
): ArtifactCatalogStats {
    return {
        artifacts: artifacts.length,
        sets: setCount,
        slots: new Set(artifacts.map((a) => a.slot)).size,
    };
}
