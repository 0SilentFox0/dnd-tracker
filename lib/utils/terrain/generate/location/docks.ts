import { type Rng, rrange } from '@/lib/utils/terrain/generate/location/params';
import type { Coast } from '@/lib/utils/terrain/generate/location/water';
import type { Building } from '@/types/terrain';

export function dockCandidates(coast: Coast, rng: Rng, nextId: () => string): Building[] {
    const out: Building[] = [];

    let u = rrange(rng, 30, 80);

    while (u < coast.length - 30) {
        const w = rrange(rng, 30, 44);

        const h = rrange(rng, 9, 12);

        const { x, y } = coast.at(u, coast.depthAt(u) + h / 2 + 2);

        out.push({ id: nextId(), x, y, w, h, r: coast.tangent, shape: 'rect', roof: 'roof-shingle', floors: 1, kind: 'dock' });
        u += w + rrange(rng, 40, 110);
    }

    return out;
}
