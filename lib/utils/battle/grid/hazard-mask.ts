import { parseCellKey } from './geometry';
import { isDamagingCell } from './terrain';

import type { TerrainCell } from '@/types/battle-grid';

export type HazardChannel =
    | 'fire'
    | 'poison'
    | 'acid'
    | 'cold'
    | 'lightning'
    | 'necrotic'
    | 'generic';

export const HAZARD_TEXTURE_SLOT: Record<
    Exclude<HazardChannel, 'generic'>,
    { tex: 0 | 1; rgb: 0 | 1 | 2 }
> = {
    fire: { tex: 0, rgb: 0 },
    poison: { tex: 0, rgb: 1 },
    acid: { tex: 0, rgb: 2 },
    cold: { tex: 1, rgb: 0 },
    lightning: { tex: 1, rgb: 1 },
    necrotic: { tex: 1, rgb: 2 },
};

export const MAX_GENERIC_TYPES = 4;

export interface HazardMaskCell {
    key: string;
    col: number;
    row: number;
    channel: HazardChannel;
    genericIndex?: number;
}

export interface HazardMask {
    cells: HazardMaskCell[];
    genericTypes: string[];
}

const NAMED = new Set<string>(Object.keys(HAZARD_TEXTURE_SLOT));

export function hazardChannelOf(type: string | undefined): HazardChannel {
    if (type === undefined) return 'fire';

    return NAMED.has(type) ? (type as HazardChannel) : 'generic';
}

const EMPTY: HazardMask = { cells: [], genericTypes: [] };

const cache = new WeakMap<Record<string, TerrainCell>, HazardMask>();

export function hazardMaskCells(
    terrain: Record<string, TerrainCell> | undefined
): HazardMask {
    if (!terrain) return EMPTY;

    const cached = cache.get(terrain);

    if (cached) return cached;

    const cells: HazardMaskCell[] = [];

    const genericTypes: string[] = [];

    for (const [key, cell] of Object.entries(terrain)) {
        if (!isDamagingCell(cell)) continue;

        const type = cell.damage?.type;

        const channel = hazardChannelOf(type);

        const { x, y } = parseCellKey(key);

        if (channel !== 'generic') {
            cells.push({ key, col: x, row: y, channel });
            continue;
        }

        let i = genericTypes.indexOf(type as string);

        if (i < 0 && genericTypes.length < MAX_GENERIC_TYPES)
            i = genericTypes.push(type as string) - 1;

        cells.push({
            key,
            col: x,
            row: y,
            channel,
            genericIndex: i < 0 ? MAX_GENERIC_TYPES - 1 : i,
        });
    }

    const result = { cells, genericTypes };

    cache.set(terrain, result);

    return result;
}

export function visibleHazardMask(
    mask: HazardMask,
    visible: ReadonlySet<string> | null | undefined
): HazardMask {
    if (!visible) return mask;

    return {
        ...mask,
        cells: mask.cells.filter((cell) => visible.has(cell.key)),
    };
}
