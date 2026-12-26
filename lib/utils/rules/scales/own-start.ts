import { takenOver } from './ready/takeover';

import { clamp } from '@/lib/utils/common/clamp';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import {
    getAtPath,
    omitAtPath,
    setAtPath,
} from '@/lib/utils/rules/systems/columns/stored-columns';

const ownPath = (id: string) => ['ext', 'scales', id];

/** Where the replaced module kept the own start of this scale */
const legacyPath = (scale: string | undefined) =>
    takenOver().find((t) => t.scale === scale)?.names.storedPath;

const integer = (v: unknown) =>
    typeof v === 'number' && Number.isInteger(v) ? v : undefined;

/** The own start a hero or creature has: in the scale's place, else in the module's; `null` there means cleared */
export function givenStart(
    characteristics: unknown,
    { id, ready }: Pick<Scale, 'id' | 'ready'>
): number | undefined {
    const own = getAtPath(characteristics, ownPath(id));

    if (own !== undefined) return integer(own);

    const legacy = legacyPath(ready);

    return legacy && integer(getAtPath(characteristics, legacy));
}

export const ownStart = (scale: Scale, characteristics: unknown): number =>
    clamp(
        givenStart(characteristics, scale) ?? scale.start,
        scale.min,
        scale.max
    );

/** For responses: the start the module kept is shown where the forms look; stored rows are not touched */
export function withOwnStarts<T extends object>(row: T): T {
    const stored = (row as { characteristics?: unknown }).characteristics;

    const shown = takenOver().reduce((out, { scale, names }) => {
        const legacy = integer(getAtPath(stored, names.storedPath));

        return legacy === undefined ||
            getAtPath(out, ownPath(scale)) !== undefined
            ? out
            : setAtPath(out, ownPath(scale), legacy);
    }, stored);

    return shown === stored ? row : { ...row, characteristics: shown };
}

/**
 * For writes: `null` drops the start from both places, and a shown legacy value sent back unchanged is not
 * copied, so an untouched row keeps its bytes.
 */
export function settleOwnStarts<T>(next: T, stored?: unknown): T {
    const sent = getAtPath(next, ['ext', 'scales']);

    if (!isRecord(sent)) return next;

    return Object.entries(sent).reduce(
        (out, [id, value]) => {
            const legacy = legacyPath(id);

            if (value === null) {
                const cleared = omitAtPath(out, ownPath(id));

                return legacy ? omitAtPath(cleared, legacy) : cleared;
            }

            const echoed =
                legacy &&
                getAtPath(stored, ownPath(id)) === undefined &&
                value === getAtPath(stored, legacy);

            if (!echoed) return out;

            const kept = omitAtPath(out, ownPath(id));

            return getAtPath(kept, legacy) === undefined
                ? setAtPath(kept, legacy, value)
                : kept;
        },
        next as Record<string, unknown>
    ) as T;
}

const SCALE_STARTS = ['ext', 'scales'];

/** All a system without persisted `characteristics` takes from a body: the own starts */
export function sentStarts(characteristics: unknown) {
    const scales = getAtPath(characteristics, SCALE_STARTS);

    if (!isRecord(scales)) return undefined;

    const valid = Object.entries(scales).filter(
        ([, v]) => v === null || integer(v) !== undefined
    );

    return { ext: { scales: Object.fromEntries(valid) } };
}

export const withSentStarts = (stored: unknown, sent: unknown) =>
    sent === undefined
        ? undefined
        : setAtPath(stored, SCALE_STARTS, getAtPath(sent, SCALE_STARTS));
