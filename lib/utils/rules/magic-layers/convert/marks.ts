import type { Charge, MagicMarks } from './types';

import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import { compactResources } from '@/lib/utils/characters/resources/hp';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { CharacterResources } from '@/types/characters/state';

const chargesWhere = (
    charges: Record<string, Charge> | undefined,
    keep: (key: string, charge: Charge) => boolean
) =>
    Object.fromEntries(
        Object.entries(charges ?? {}).filter(([key, c]) => keep(key, c))
    );

/** Marks without the empty parts */
export function packMarks({
    slotsSpent = {},
    charges = {},
}: MagicMarks): MagicMarks {
    return {
        ...(Object.keys(slotsSpent).length > 0 && { slotsSpent }),
        ...(Object.keys(charges).length > 0 && { charges }),
    };
}

export const marksOf = (r: CharacterResources): MagicMarks =>
    packMarks({
        slotsSpent: r.slotsSpent,
        charges: chargesWhere(r.charges, isMagicPool),
    });

/** Replaces the magic marks of the sheet; everything else stays */
export const withMarks = (
    r: CharacterResources,
    marks: MagicMarks
): CharacterResources =>
    compactResources({
        ...r,
        slotsSpent: marks.slotsSpent,
        charges: {
            ...chargesWhere(r.charges, (key) => !isMagicPool(key)),
            ...marks.charges,
        },
    });

const spentOnly = ({ slotsSpent = {}, charges }: MagicMarks): MagicMarks =>
    packMarks({
        slotsSpent: Object.fromEntries(
            Object.entries(slotsSpent).filter(([, n]) => n > 0)
        ),
        charges: chargesWhere(charges, (_, c) => c.used > 0),
    });

export const sameMarks = (a: MagicMarks, b: MagicMarks): boolean =>
    jsonEqual(spentOnly(a), spentOnly(b));
