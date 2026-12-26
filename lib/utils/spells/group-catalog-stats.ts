import type { SpellGroup } from '@/types/content/spells';

export interface SpellGroupCatalogStats {
    groups: number;
    withIcon: number;
    colored: number;
}

export function spellGroupCatalogStats(
    groups: Pick<SpellGroup, 'color' | 'icon'>[]
): SpellGroupCatalogStats {
    return {
        groups: groups.length,
        withIcon: groups.filter((g) => g.icon).length,
        colored: groups.filter((g) => g.color).length,
    };
}
