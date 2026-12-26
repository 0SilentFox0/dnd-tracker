'use client';

import { useMemo, useState } from 'react';

import {
    isWaterStamp,
    PALETTE_STAMPS,
    STAMP_BIOMES,
    type StampBiome,
    type StampDef,
} from '@/lib/constants/map-art/stamps';

export const ALL_CATEGORIES = 'all';

const TERRAIN_BIOMES: readonly StampBiome[] = ['terrain', 'decor'];

/** Terrain categories hold up to a dozen variants each, so the all-categories view shows one per category. */
const firstPerCategory = (defs: readonly StampDef[]): StampDef[] => {
    const seen = new Set<string>();

    return defs.filter((d) => !seen.has(d.category) && seen.add(d.category));
};

export function useStampPalette(t: (key: string) => string, water = false) {
    const [biome, setBiome] = useState<StampBiome>(STAMP_BIOMES[0]);

    const [category, setCategory] = useState(ALL_CATEGORIES);

    const [query, setQuery] = useState('');

    const inBiome = useMemo(
        () =>
            PALETTE_STAMPS.filter((d) =>
                water ? isWaterStamp(d) : d.biome === biome && !isWaterStamp(d)
            ),
        [biome, water]
    );

    const categories = useMemo(
        () => [...new Set(inBiome.map((d) => d.category))],
        [inBiome]
    );

    const items = useMemo<StampDef[]>(() => {
        const q = query.trim().toLowerCase();

        const matched = inBiome.filter(
            (d) =>
                (category === ALL_CATEGORIES || d.category === category) &&
                (!q || t(d.nameKey).toLowerCase().includes(q))
        );

        const grouped = water || TERRAIN_BIOMES.includes(biome);

        return grouped && category === ALL_CATEGORIES && !q
            ? firstPerCategory(matched)
            : matched;
    }, [inBiome, category, query, t, biome, water]);

    return {
        biome,
        setBiome: (next: StampBiome) => {
            setBiome(next);
            setCategory(ALL_CATEGORIES);
        },
        category,
        setCategory,
        categories,
        query,
        setQuery,
        items,
    };
}
