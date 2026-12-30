import { copyOf, isCopy, withCopies } from './copies';
import { blockersOf } from './rect';
import { cleanPlace } from './style';
import type {
    HudBlocksOf,
    HudKey,
    HudPlace,
    HudRegistry,
    HudZone,
} from './types';
import { HUD_ZONES } from './zones';

import { clamp } from '@/lib/utils/common/clamp';
import { isRecord } from '@/lib/utils/common/records/is-record';

const isZone = (value: unknown): value is HudZone =>
    typeof value === 'string' && Object.hasOwn(HUD_ZONES, value);

function placeOf<Id extends string>(
    registry: HudRegistry<Id>,
    id: Id,
    raw: unknown
): HudPlace {
    const spec = registry.blocks[id];

    const { zones, min, max, default: base } = spec;

    const stored = isRecord(raw) ? raw : {};

    const side = (key: 'w' | 'h') => {
        const value = stored[key];

        return typeof value === 'number' && Number.isFinite(value)
            ? clamp(Math.round(value), min[key], max[key])
            : base[key];
    };

    return {
        z: isZone(stored.z) && zones.includes(stored.z) ? stored.z : base.z,
        w: side('w'),
        h: side('h'),
        ...cleanPlace(spec, stored),
    };
}

/** A required block cannot be dropped: it looks for another free zone */
function freeSeat<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    place: HudPlace
): HudPlace {
    const { zones, min } = registry.blocks[id];

    for (const size of [place, min])
        for (const z of [place.z, ...zones]) {
            const next = { ...place, z, w: size.w, h: size.h };

            if (!blockersOf(registry, blocks, id, next).length) return next;
        }

    return place;
}

export function readBlocks<Id extends string>(
    registry: HudRegistry<Id>,
    raw: Record<string, unknown>
): HudBlocksOf<Id> {
    const kept = Object.fromEntries(
        Object.entries(raw).filter(
            ([key, value]) => !isCopy(key) || isRecord(value)
        )
    );

    const all = withCopies(registry, kept);

    type Key = HudKey<Id>;

    const blocks: HudBlocksOf<Key> = {};

    // stored blocks take their places first, new ones only get what is left
    const known = all.priority.filter((id) => Object.hasOwn(kept, id));

    const added = all.priority.filter((id) => !Object.hasOwn(kept, id));

    const paired = (id: Key) =>
        isCopy(id) || Object.hasOwn(all.blocks, copyOf(id));

    for (const id of [...known, ...added]) {
        const { required, defaultOff, default: base } = all.blocks[id];

        const stored = Object.hasOwn(kept, id);

        if (!required && (stored ? kept[id] === null : defaultOff)) {
            blocks[id] = null;
            continue;
        }

        const place = stored ? placeOf(all, id, kept[id]) : base;

        if (!paired(id)) delete place.see;

        if (!blockersOf(all, blocks, id, place).length) blocks[id] = place;
        else if (required) blocks[id] = freeSeat(all, blocks, id, place);
        else if (!isCopy(id)) blocks[id] = null;
    }

    // a copy that found no place takes its original's audience with it
    for (const id of registry.priority) {
        const place = blocks[id];

        if (place?.see && !isCopy(id) && !blocks[copyOf(id)])
            delete place.see;
    }

    return blocks;
}
