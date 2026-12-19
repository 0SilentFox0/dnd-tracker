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

export const SNOW_LEVEL = 0.4;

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

export const WM_NATURE_CATEGORIES: readonly string[] = [...Object.values(WM_CATEGORY), ...WM_EXTRA_CATEGORIES];

export const isWmCategory = (cat: string) => cat.startsWith('wm-');

export const isSettlementSymbol = (t: string) => /^(wm-)?(castle|city|town|village|tower|ruins)/.test(t);

export const SETTLEMENT_GRADE = 0.4;

export const isMountSymbol = (t: string) => /^(wm-)?mountain/.test(t);

export const isTreeSymbol = (t: string) => /^(wm-)?(tree|pine|palm|forest-clump)/.test(t) && !t.endsWith('-snow');

/** Snowy conifer category for a hand-placed tree standing on snow; the map-styled one when the catalog has it. */
export function snowTreeOf(stamp: { t: string; v: number }, variantsOf: (cat: string) => readonly string[]): { t: string; v: number } {
    const cat = [WM_CATEGORY['pine-snow'], 'pine-snow'].find((c) => variantsOf(c).length > 0);

    if (!cat) return stamp;

    return { t: cat, v: stamp.v % variantsOf(cat).length };
}
