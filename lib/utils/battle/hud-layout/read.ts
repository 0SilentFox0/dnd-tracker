import { blockersOf } from './rect';

import {
    HUD_BLOCKS,
    HUD_PRIORITY,
    HUD_ZONES,
} from '@/lib/constants/battle/hud';
import { clamp } from '@/lib/utils/common/clamp';
import { logger } from '@/lib/utils/common/logger';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type {
    HudBlockId,
    HudBlocks,
    HudPlace,
    HudZone,
    UiLayout,
} from '@/types/battle/interface';

const isZone = (value: unknown): value is HudZone =>
    typeof value === 'string' && Object.hasOwn(HUD_ZONES, value);

function placeOf(id: HudBlockId, raw: unknown): HudPlace {
    const { zones, min, max, default: base } = HUD_BLOCKS[id];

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
    };
}

/** A required block cannot be dropped: it looks for another free zone */
function freeSeat(
    blocks: HudBlocks,
    id: HudBlockId,
    place: HudPlace
): HudPlace {
    const { zones, min } = HUD_BLOCKS[id];

    for (const size of [place, min])
        for (const z of [place.z, ...zones]) {
            const next = { z, w: size.w, h: size.h };

            if (!blockersOf(blocks, id, next).length) return next;
        }

    return place;
}

function readBlocks(raw: Record<string, unknown>): HudBlocks {
    const blocks: HudBlocks = {};

    // stored blocks take their places first, new ones only get what is left
    const known = HUD_PRIORITY.filter((id) => Object.hasOwn(raw, id));

    const added = HUD_PRIORITY.filter((id) => !Object.hasOwn(raw, id));

    for (const id of [...known, ...added]) {
        const { required, defaultOff, default: base } = HUD_BLOCKS[id];

        const stored = Object.hasOwn(raw, id);

        if (!required && (stored ? raw[id] === null : defaultOff)) {
            blocks[id] = null;
            continue;
        }

        const place = stored ? placeOf(id, raw[id]) : base;

        if (!blockersOf(blocks, id, place).length) blocks[id] = place;
        else blocks[id] = required ? freeSeat(blocks, id, place) : null;
    }

    return blocks;
}

/** Never throws: a broken layout must not keep a battle from opening */
export function readUiLayout(raw: unknown): UiLayout | null {
    if (raw === null || raw === undefined) return null;

    if (!isRecord(raw) || raw.v !== 1) {
        logger.warn('Unreadable battle interface layout');

        return null;
    }

    if (!isRecord(raw.battle)) return { v: 1 };

    const { blocks, actions } = raw.battle;

    const battle: NonNullable<UiLayout['battle']> = {};

    if (isRecord(blocks)) battle.blocks = readBlocks(blocks);

    if (Array.isArray(actions))
        battle.actions = actions.filter(
            (id): id is string => typeof id === 'string'
        );

    return battle.blocks || battle.actions?.length
        ? { v: 1, battle }
        : { v: 1 };
}
