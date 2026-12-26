import { type QueryClient, useQueryClient } from '@tanstack/react-query';

import { spellKeys } from './keys';

import {
    patchRows,
    placeRow,
    storeRecord,
} from '@/lib/hooks/common/list/cached-rows';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import { type SpellListRef, spellListRef } from '@/lib/utils/spells/refs';
import type { Spell } from '@/types/content/spells';

const byLevel = (a: { level: number }, b: { level: number }) =>
    a.level - b.level;

/** Puts a saved spell into every cached query of the campaign that shows it */
export function putSpell(
    client: QueryClient,
    campaignId: string,
    spell: Spell
) {
    storeRecord(client, spellKeys.detail(campaignId, spell.id), spell);
    patchRows<Spell>(client, spellKeys.list(campaignId), (rows) =>
        placeRow(rows, spell, byLevel)
    );

    // the card model brings the zod spell schema, which battle and map bundles must not carry
    if (client.getQueryState(spellKeys.rows(campaignId)))
        void import('@/lib/utils/spells/list-row').then(({ spellListRow }) =>
            patchRows<SpellListRow>(
                client,
                spellKeys.rows(campaignId),
                (rows) => placeRow(rows, spellListRow(spell), byLevel)
            )
        );

    patchRows<SpellListRef>(client, spellKeys.refs(campaignId), (rows) =>
        placeRow(rows, spellListRef(spell), byLevel)
    );

    // book rows are built from the stored rules on the server
    void client.invalidateQueries({
        queryKey: spellKeys.byIdsAll(campaignId),
        predicate: ({ queryKey }) =>
            String(queryKey[3]).split(',').includes(spell.id),
    });
}

export function usePutSpell(campaignId: string) {
    const client = useQueryClient();

    return (spell: Spell) => putSpell(client, campaignId, spell);
}
