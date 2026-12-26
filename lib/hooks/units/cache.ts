import type { QueryClient } from '@tanstack/react-query';

import { unitKeys } from './keys';

import type { UnitListItem } from '@/lib/api/units';
import {
    patchRows,
    placeRow,
    storeRecord,
} from '@/lib/hooks/common/list/cached-rows';
import {
    type UnitCompact,
    unitCompact,
    unitKnowsSpell,
} from '@/lib/utils/units/view/compact';
import { type UnitListRow, unitListRow } from '@/lib/utils/units/view/list-row';
import type { Unit } from '@/types/content/units';

type Ordered = Pick<Unit, 'level' | 'name'>;

const byLevelAndName = (a: Ordered, b: Ordered) =>
    a.level - b.level || a.name.localeCompare(b.name);

/** Puts a saved unit into every cached query of the campaign that shows it */
export function putUnit(client: QueryClient, campaignId: string, unit: Unit) {
    storeRecord(client, unitKeys.detail(campaignId, unit.id), unit);

    // list rows come without the full abilities
    const { abilities: _, abilityIssues: __, ...row } = unit;

    patchRows<Unit>(client, unitKeys.list(campaignId), (rows) =>
        placeRow(rows, row, byLevelAndName)
    );
    patchRows<UnitListRow>(client, unitKeys.rows(campaignId), (rows) =>
        placeRow(rows, unitListRow(unit), byLevelAndName)
    );
    patchRows<UnitCompact>(client, unitKeys.compact(campaignId), (rows) =>
        placeRow(rows, unitCompact(unit), byLevelAndName)
    );

    const { id, name, avatar } = unit;

    for (const { queryKey } of client
        .getQueryCache()
        .findAll({ queryKey: unitKeys.knowingAll(campaignId) }))
        patchRows<UnitListItem>(client, queryKey, (rows) => {
            const listed = rows.some((r) => r.id === id);

            if (!unitKnowsSpell(unit, String(queryKey[3])))
                return listed ? rows.filter((r) => r.id !== id) : rows;

            // these rows carry no level, so the place of a new one is unknown
            return listed
                ? rows.map((r) => (r.id === id ? { id, name, avatar } : r))
                : null;
        });
}
