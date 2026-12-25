import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { getCachedSpells } from '@/lib/cache/reference-data';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { type SpellListRow, spellListRow } from '@/lib/utils/spells/list-row';
import { spellListRef } from '@/lib/utils/spells/refs';
import type { Spell } from '@/types/spells';

/** The DM library rows, for `GET …/spells?rows=1` and the first HTML of its page */
export async function readSpellRows(
    campaignId: string
): Promise<SpellListRow[]> {
    const spells = await getCachedSpells(campaignId);

    return (spells as unknown as Spell[]).map(spellListRow);
}

export async function readSpellRefs({
    id,
}: {
    id: string;
}): Promise<NextResponse> {
    try {
        const access = await requireCampaignAccess(id, false);

        if (access instanceof NextResponse) return access;

        const spells = await getCachedSpells(id);

        return NextResponse.json(spells.map(spellListRef), {
            headers: PRIVATE_NO_STORE_HEADERS,
        });
    } catch (error) {
        return handleApiError(error, { action: 'list spell refs' });
    }
}
