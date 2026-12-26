import { boundsOf, ITEM_KEYS, type ItemKey, type SettlementItem } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { compassBox, titleBox } from '@/lib/utils/canvas/terrain/settlement/cartouche';
import type { Box } from '@/lib/utils/canvas/terrain/settlement/style';
import type { Settlement } from '@/types/maps/terrain';

/** Items painted on the ground, under everything that stands. */
const GROUND_ITEMS: ReadonlySet<ItemKey> = new Set(['fields', 'roads', 'paths', 'yards', 'lots', 'plazas', 'greens']);

/** What the picture as a whole depends on. */
const WHOLE_KEYS = ['seedKey', 'kind', 'w', 'h', 'biome', 'opts', 'river', 'coast', 'ponds', 'wallPoly', 'cityPoly', 'gates', 'gateIdx', 'castle'] as const satisfies readonly (keyof Settlement)[];

/** A gate cuts its wall and drops towers far beyond its own box. */
const gatesChanged = (a: Settlement, b: Settlement) => a.ugates.length !== b.ugates.length || a.ugates.some((g, i) => g !== b.ugates[i]);

const WATER_KEYS = ['river', 'coast', 'ponds', 'w', 'h', 'seedKey', 'kind'] as const satisfies readonly (keyof Settlement)[];

export interface SettlementChanges {
    /** Nothing of the old picture can stay. */
    whole: boolean;
    /** Where the ground is another; what stands on it is painted anew with it. */
    ground: Box[];
    top: Box[];
}

const differs = (a: Settlement, b: Settlement, keys: readonly (keyof Settlement)[]) => keys.some((k) => a[k] !== b[k]);

/** The fountain gives way to the market hall. */
const hasHall = (s: Settlement) => s.houses.some((h) => h.id === s.hallId);

/** Items that came or went; null when those that stayed are in another order. */
function changedItems(a: readonly SettlementItem[], b: readonly SettlementItem[]): SettlementItem[] | null {
    const before = new Set(a);

    const after = new Set(b);

    const stayed = a.filter((it) => after.has(it));

    let i = 0;

    for (const it of b) if (before.has(it) && stayed[i++] !== it) return null;

    return [...a.filter((it) => !after.has(it)), ...b.filter((it) => !before.has(it))];
}

/** Which parts of the picture are another after an edit: every item that came, went or was replaced. */
export function changesOf(a: Settlement, b: Settlement): SettlementChanges {
    const out: SettlementChanges = { whole: differs(a, b, WHOLE_KEYS) || gatesChanged(a, b), ground: [], top: [] };

    if (out.whole) return out;

    for (const key of ITEM_KEYS) {
        if (a[key] === b[key]) continue;

        const items = changedItems(a[key], b[key]);

        if (!items) return { whole: true, ground: [], top: [] };

        out[GROUND_ITEMS.has(key) ? 'ground' : 'top'].push(...items.map((it) => boundsOf(key, it)));
    }

    if (b.plazas[0] && hasHall(a) !== hasHall(b)) out.ground.push(boundsOf('plazas', b.plazas[0]));

    if (a.name !== b.name || a.subtitle !== b.subtitle) out.top.push(titleBox(b.w));

    return out;
}

export const labelChanges = (s: Settlement): Box[] => [compassBox(s.h)];

export const waterChanged = (a: Settlement, b: Settlement): boolean => differs(a, b, WATER_KEYS);
