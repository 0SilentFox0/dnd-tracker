import type { Box } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox, centroid, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { GATE_HT, GATE_ROOF, liftSu, roofRiseSu } from '@/lib/utils/terrain/settlement/oblique';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, SBoat, SBuilding, SDecor, SDock, Settlement, SField, SGate, STower, STree } from '@/types/maps/terrain';

/** How far the blur carries a shadow: three sigmas of the widest one and a pixel. */
export const SHADOW_BLUR = 9;

/** The longest `st-*` sprite of a kind, height to width; the pictures are measured by the test. */
export const SPRITE_ASPECT = { poplar: 4, tree: 2.2, tall: 3.9, prop: 1.65, boat: 1.1 } as const;

const boxAt = (pts: Pt[], side: number, up = side, down = side): Box => {
    const [x0, y0, x1, y1] = bbox(pts);

    return [x0 - side, y0 - up, x1 + side, y1 + down];
};

/** Shadow of a wall one storey high, stretched as in the painted look. */
const SHADE = 7 * 1.25;

function houseBox(b: SBuilding): Box {
    const parts = b.kind === 'dome' ? [] : partsOf(b);

    const ht = Math.max(b.ht || 1, ...parts.map((q) => q.ht ?? 0));

    const post = b.post ?? [];

    const round = b.kind === 'dome' ? [{ x: b.x, y: b.y, r: (b.r ?? 17) + 6 }] : post;

    const pts = [
        ...parts.flatMap((q) => rectCorners(q)),
        ...(b.pre ?? []).flatMap((q) => rectCorners(q)),
        ...round.flatMap(({ x, y, r }): Pt[] => [[x - r, y - r], [x + r, y + r]]),
    ];

    // 13 is the spire of a keep
    const roof = Math.max(13, ...parts.map(roofRiseSu), ...round.map((q) => q.r * 2));

    // 2 is how far the shadow stands out of the walls
    const shade = Math.max(8, SHADE * ht) + 2 + SHADOW_BLUR;

    return boxAt(pts, shade, liftSu(ht) * 1.2 + roof + 3, shade);
}

function treeBox({ x, y, r, sp }: STree): Box {
    const up = Math.max(3.4, 2.4 * (sp === 'poplar' ? SPRITE_ASPECT.poplar : SPRITE_ASPECT.tree));

    return boxAt([[x, y]], 1.7 * r + SHADOW_BLUR, up * r + SHADOW_BLUR, 1.7 * r + SHADOW_BLUR);
}

function decorBox({ t, x, y, s }: SDecor): Box {
    const k = s || 1;

    if (t === 'windmill') return boxAt([[x, y]], 38 * k + SHADOW_BLUR, 52 * k + SHADOW_BLUR);

    const tall = t === 'grave' || t === 'sign';

    return boxAt([[x, y]], 18 * k, 14 * k * (tall ? SPRITE_ASPECT.tall : SPRITE_ASPECT.prop) + 2, 18 * k);
}

const towerBox = ({ x, y, r }: STower): Box => boxAt([[x, y]], 1.2 * r + 6 + SHADOW_BLUR, 3.2 * r + 24, 1.2 * r + 8 + SHADOW_BLUR);

/** Half diagonal of a gatehouse with the eaves of its roof, su. */
const GATE_SPAN = 22;

const gateBox = ({ x, y }: SGate): Box => boxAt([[x, y]], GATE_SPAN, GATE_SPAN + liftSu(GATE_HT) + GATE_ROOF);

const dockBox = ({ a, b, w }: SDock): Box => boxAt([a, b], w / 2 + 8);

const boatBox = ({ x, y, len }: SBoat): Box => boxAt([[x, y]], 0.75 * len + 8, SPRITE_ASPECT.boat * len + 8);

/** The hay of a field stands around its centre, over the edge of a narrow one. */
function fieldBox({ poly, hay }: SField): Box {
    const [cx, cy] = centroid(poly);

    return boxAt(hay ? [...poly, [cx - 26, cy - 21], [cx + 28, cy + 23]] : poly, 5);
}

/** What an item may cover on the picture in any look, its shadow included. */
const BOUNDS = {
    fields: fieldBox,
    roads: ({ pts, w }) => boxAt(pts, w / 2 + 7),
    paths: ({ pts, w }) => boxAt(pts, w / 2 + 3),
    yards: (y) => boxAt(rectCorners(y), 2),
    lots: ({ poly }) => boxAt(poly, 2),
    plazas: (poly) => boxAt(poly, 4),
    greens: ({ x, y, r }) => boxAt([[x, y]], r + 2),
    uplazas: ({ poly }) => boxAt(poly, 4),
    ubaileys: ({ poly }) => boxAt(poly, 2),
    uyards: (y) => boxAt(rectCorners(y), 2),
    bridges: ({ x, y, a, l, w }) => boxAt(rectCorners({ x, y, a, w: l, h: w }), 9),
    docks: dockBox,
    boats: boatBox,
    houses: houseBox,
    trees: treeBox,
    decor: decorBox,
    stalls: (t) => boxAt(rectCorners(t), 7 + SHADOW_BLUR, 24),
    towers: towerBox,
    utowers: towerBox,
    ugates: gateBox,
    uwalls: ({ run }) => boxAt(run, 13 + SHADOW_BLUR, 26, 15 + SHADOW_BLUR),
} satisfies { [K in keyof Settlement]?: Settlement[K] extends (infer T)[] ? (item: T) => Box : never };

export type ItemKey = keyof typeof BOUNDS;

export const ITEM_KEYS = Object.keys(BOUNDS) as ItemKey[];

export type SettlementItem = Settlement[ItemKey][number];

export const wallBox = (a: Pt, b: Pt): Box => boxAt([a, b], 8, 20);

const known = new WeakMap<object, Box>();

export function boundsOf<K extends ItemKey>(key: K, item: Settlement[K][number]): Box {
    let box = known.get(item);

    if (!box) {
        box = (BOUNDS[key] as (it: Settlement[K][number]) => Box)(item);
        known.set(item, box);
    }

    return box;
}

export const meets = (a: Box, b: Box): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** The settlement without the items that cannot be seen in `area`; those that stay keep their order. */
export function itemsIn(s: Settlement, area: Box | undefined): Settlement {
    if (!area) return s;

    // gates break the walls and move their towers far beyond their own box, so all of them stay
    const seen = ITEM_KEYS.filter((key): boolean => key !== 'ugates').map((key) => {
        const items: readonly SettlementItem[] = s[key];

        return [key, items.filter((it) => meets(boundsOf(key, it), area))];
    });

    return { ...s, ...Object.fromEntries(seen) };
}
