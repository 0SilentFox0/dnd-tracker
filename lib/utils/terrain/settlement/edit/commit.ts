import { type Bundle, BUNDLE_KEYS, fpOfItems } from '@/lib/utils/terrain/settlement/edit/footprints';
import { distPoly, polyD } from '@/lib/utils/terrain/settlement/geometry';
import { roundValue } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement } from '@/types/terrain';

export function commitBundle(s: Settlement, add: Bundle): Settlement {
    const count = BUNDLE_KEYS.reduce((n, k) => n + add[k].length, 0);

    if (!count) return s;

    const base = s.nextId;

    const g = base;

    let id = base;

    const tagged = {} as Record<string, { id: number; g?: number; u?: 1 }[]>;

    for (const k of BUNDLE_KEYS) {
        tagged[k] = add[k].map((it) => ({ ...(roundValue(it, '') as typeof it), id: id++, g, u: 1 as const }));
    }

    const t = tagged as unknown as Bundle;

    const fps = fpOfItems(t).filter((f) => f.k !== 'k');

    let trees = s.trees;

    if (trees.length && fps.length) {
        trees = trees.filter(
            (tr) =>
                !fps.some(
                    (f) =>
                        tr.x >= f.bb[0] - tr.r &&
                        tr.x <= f.bb[2] + tr.r &&
                        tr.y >= f.bb[1] - tr.r &&
                        tr.y <= f.bb[3] + tr.r &&
                        polyD(f.poly, tr.x, tr.y) < tr.r * 0.6,
                ),
        );
    }

    if (t.roads.length) {
        const R = t.roads[0];

        trees = trees.filter((tr) => distPoly(R.pts, tr.x, tr.y) > R.w / 2 + tr.r * 0.5);
    }

    if (t.uwalls.length && !t.ubaileys.length) {
        const w = t.uwalls[0];

        trees = trees.filter((tr) => distPoly(w.run, tr.x, tr.y) > 8 + tr.r * 0.5);
    }

    const next: Settlement = { ...s, trees, nextId: base + count };

    const out = next as unknown as Record<string, unknown[]>;

    for (const k of BUNDLE_KEYS) {
        if (tagged[k].length) out[k] = [...out[k], ...tagged[k]];
    }

    return next;
}
