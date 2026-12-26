import type { FeatEntry } from '@/types/content/feats';

export interface FeatCatalogStats {
    feats: number;
    types: number;
    repeatable: number;
}

export function featCatalogStats(
    feats: Pick<FeatEntry, 'type' | 'repeatable'>[]
): FeatCatalogStats {
    return {
        feats: feats.length,
        types: new Set(feats.map((f) => f.type)).size,
        repeatable: feats.filter((f) => f.repeatable).length,
    };
}
