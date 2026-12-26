import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { getCachedSpells } from '@/lib/cache/reference-data';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import { type SpellListRow, spellListRow } from '@/lib/utils/spells/list-row';
import { spellListRef } from '@/lib/utils/spells/refs';

/** The DM library rows, for `GET …/spells?rows=1` and the first HTML of its page */
export async function readSpellRows(
    campaignId: string
): Promise<SpellListRow[]> {
    const spells = await getCachedSpells(campaignId);

    return spells.map(spellListRow);
}

export async function readSpellRefs({
    id,
}: {
    id: string;
}): Promise<NextResponse> {
    return withAccess(id, 'list spell refs', async () => {
        const spells = await getCachedSpells(id);

        return NextResponse.json(spells.map(spellListRef), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    });
}
