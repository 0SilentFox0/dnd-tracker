import { SNOW_LINE } from '@/lib/constants/terrain/atlas';

export type PaintedCategory =
    | 'tree'
    | 'pine'
    | 'pine-snow'
    | 'palm'
    | 'tree-dead'
    | 'mountain'
    | 'mountain-snow'
    | 'mountain-range'
    | 'hill';

export interface PaintedPick {
    snow: number;
    /** Max of the ash and badlands coverage. */
    dead: number;
    mount: number;
    /** The 2-cell neighbourhood is mountain too. */
    rangeOk: boolean;
    /** Uniform draw in [0, 1) already used for the schematic pine split. */
    roll: number;
    jungle?: number;
    steppe?: number;
    /** Relief height at the peak (atlas look); when set it decides the snow cap instead of the snow mask. */
    height?: number;
}

export const SNOW_LEVEL = 0.4;

export function paintedForest({ snow, dead, roll, jungle = 0, steppe = 0 }: PaintedPick): PaintedCategory {
    if (snow > SNOW_LEVEL) return 'pine-snow';

    if (dead > 0.5) return 'tree-dead';

    if (jungle > 0.5) return 'palm';

    if (steppe > 0.5) return 'pine';

    return roll > 0.8 ? 'pine' : 'tree';
}

export function paintedMount({ snow, mount, rangeOk, height }: PaintedPick): PaintedCategory {
    const capped = height === undefined ? snow > SNOW_LEVEL : height + SNOW_LINE.snowShift * snow > SNOW_LINE.height;

    if (capped) return 'mountain-snow';

    if (mount > 0.85 && rangeOk) return 'mountain-range';

    if (mount > 0.25 && mount < 0.45) return 'hill';

    return 'mountain';
}

/** Map-styled catalog categories (docs/superpowers/plans/REQUEST-sea-stamps.md); used instead of the legacy ones once present. */
export const WM_CATEGORY: Readonly<Record<PaintedCategory, string>> = {
    tree: 'wm-tree-broadleaf',
    pine: 'wm-tree-conifer',
    'pine-snow': 'wm-tree-conifer-snow',
    palm: 'wm-tree-tropical',
    'tree-dead': 'wm-tree-dead',
    mountain: 'wm-mountain',
    'mountain-snow': 'wm-mountain-snow',
    'mountain-range': 'wm-mountain-range',
    hill: 'wm-hill',
};

export const WM_EXTRA_CATEGORIES = ['wm-forest-clump', 'wm-forest-clump-conifer', 'wm-mountain-desert'] as const;

export const WM_CATEGORIES: readonly string[] = [...Object.values(WM_CATEGORY), ...WM_EXTRA_CATEGORIES];

export const isWmCategory = (cat: string) => cat.startsWith('wm-');

export interface PickCtx extends PaintedPick {
    kind: 'tree' | 'mount';
    desert: number;
    /** forest > 0.8 across a 2x2 block of cells. */
    dense: boolean;
}

type Catalog = Readonly<Record<string, { variants: readonly string[] } | undefined>>;

const has = (catalog: Catalog, cat: string) => (catalog[cat]?.variants.length ?? 0) > 0;

export function pickPaintedCategory(ctx: PickCtx, catalog: Catalog): string {
    let cat: PaintedCategory = ctx.kind === 'tree' ? paintedForest(ctx) : paintedMount(ctx);

    if (cat === 'palm' && !has(catalog, 'palm')) cat = 'tree';

    if (ctx.kind === 'tree' && ctx.dense && cat !== 'tree-dead') {
        const clump = cat === 'pine' || cat === 'pine-snow' ? 'wm-forest-clump-conifer' : 'wm-forest-clump';

        if (has(catalog, clump)) return clump;
    }

    if (cat === 'mountain' && ctx.desert > 0.5 && has(catalog, 'wm-mountain-desert')) return 'wm-mountain-desert';

    const wm = WM_CATEGORY[cat];

    return has(catalog, wm) ? wm : cat;
}
