import { SNOW_LEVEL, WM_CATEGORY } from './painted-pick';
import { type BiomeSample } from './stamp-grade';

import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';

export type CarpetKind = 'forest' | 'mount' | 'hills' | 'snow' | 'desert' | 'badlands' | 'grass' | 'crystal' | 'necrotic' | 'cave';

export interface CarpetCtx {
    kind: CarpetKind;
    roll: number;
    snow: number;
    desert: number;
    weights: BiomeSample['weights'];
    rangeWeight?: number;
}

type Catalog = Readonly<Record<string, { variants: readonly string[] } | undefined>>;

type Entries = Array<[string, number]>;

const has = (catalog: Catalog, cat: string) => (catalog[cat]?.variants.length ?? 0) > 0;

const SETS = ATLAS_CARPET.sets;

// Walked in order until the catalog has the category (or its wm-* twin).
const FALLBACK: Readonly<Record<string, readonly string[]>> = {
    'pine-snow': ['pine', 'tree'],
    pine: ['tree'],
    'jungle-tree': ['palm', 'tree'],
    palm: ['tree'],
    'swamp-tree': ['tree-dead', 'tree'],
    'tree-dead': ['tree'],
    'mountain-snow': ['mountain'],
    'mountain-range': ['mountain'],
    'wm-mountain-desert': ['mountain'],
    dune: ['rock'],
    'wm-tree-broadleaf': ['tree'],
    'wm-forest-clump': ['wm-tree-broadleaf', 'tree'],
};

const entries = (w: Record<string, number>): Entries => Object.entries(w);

function forestEntries(c: CarpetCtx): Entries {
    const dead = Math.max(c.weights.ash, c.weights.badlands);

    if (c.snow > SNOW_LEVEL) return entries(SETS.forest.snow);

    if (c.weights.glowmoss > 0.5) return entries(SETS.forest.enchanted);

    if (dead > 0.5) return entries(SETS.forest.dead);

    if (c.weights.jungle > 0.5) return entries(SETS.forest.jungle);

    if (c.weights.swamp > 0.5) return entries(SETS.forest.swamp);

    if (c.weights.steppe > 0.5) return entries(SETS.forest.steppe);

    return entries(SETS.forest.grass);
}

const mountEntries = (c: CarpetCtx): Entries => {
    if (c.snow > SNOW_LEVEL) return [['mountain-snow', 1]];

    if (c.desert > 0.5) return [['wm-mountain-desert', 1]];

    const range = c.rangeWeight ?? 0;

    return range > 0 ? [['mountain-range', range], ['mountain', 1 - range]] : [['mountain', 1]];
};

export const CARPET_SETS: Record<CarpetKind, { density: number; pick: (c: CarpetCtx) => Array<[string, number]> }> = {
    forest: { density: SETS.forest.density, pick: forestEntries },
    mount: { density: SETS.mount.density, pick: mountEntries },
    hills: { density: SETS.hills.density, pick: () => [['hill', 1]] },
    snow: { density: SETS.snow.density, pick: () => [['pine-snow', 1]] },
    desert: { density: SETS.desert.density, pick: () => entries(SETS.desert.weights) },
    badlands: { density: SETS.badlands.density, pick: () => entries(SETS.badlands.weights) },
    grass: { density: SETS.grass.density, pick: () => [['bush', 1]] },
    crystal: { density: SETS.crystal.density, pick: () => [['crystal', 1]] },
    necrotic: { density: SETS.necrotic.density, pick: () => entries(SETS.necrotic.weights) },
    cave: { density: SETS.cave.density, pick: () => entries(SETS.cave.weights) },
};

function resolve(catalog: Catalog, cat: string): string | null {
    for (const c of [cat, ...(FALLBACK[cat] ?? [])]) {
        const wm = (WM_CATEGORY as Record<string, string | undefined>)[c];

        if (wm && has(catalog, wm)) return wm;

        if (has(catalog, c)) return c;
    }

    return null;
}

export function pickCarpetCategory(ctx: CarpetCtx, catalog: Catalog): string | null {
    let acc = 0;

    for (const [cat, w] of CARPET_SETS[ctx.kind].pick(ctx)) {
        acc += w;

        if (ctx.roll < acc) return resolve(catalog, cat) ?? (ctx.kind === 'forest' ? resolve(catalog, 'tree') : null);
    }

    return null;
}

function allCategories(): string[] {
    const ctx = (kind: CarpetKind, over: Partial<CarpetCtx>, weights: Partial<BiomeSample['weights']> = {}): CarpetCtx => ({
        kind,
        roll: 0,
        snow: 0,
        desert: 0,
        weights: { desert: 0, snow: 0, jungle: 0, swamp: 0, steppe: 0, badlands: 0, ash: 0, volcanic: 0, savanna: 0, necrotic: 0, cave: 0, glowmoss: 0, ...weights },
        ...over,
    });

    const base: string[] = [];

    for (const kind of Object.keys(CARPET_SETS) as CarpetKind[]) {
        const variants = [
            ctx(kind, {}),
            ctx(kind, { snow: 1 }),
            ctx(kind, { desert: 1 }),
            ctx(kind, {}, { ash: 1 }),
            ctx(kind, {}, { jungle: 1 }),
            ctx(kind, {}, { swamp: 1 }),
            ctx(kind, {}, { steppe: 1 }),
            ctx(kind, {}, { glowmoss: 1 }),
        ];

        for (const v of variants) base.push(...CARPET_SETS[kind].pick(v).map(([c]) => c));
    }

    const chain = base.flatMap((c) => [c, ...(FALLBACK[c] ?? [])]);

    return [...new Set(chain.flatMap((c) => [c, (WM_CATEGORY as Record<string, string | undefined>)[c] ?? c]))];
}

export const CARPET_CATEGORIES: readonly string[] = allCategories();
