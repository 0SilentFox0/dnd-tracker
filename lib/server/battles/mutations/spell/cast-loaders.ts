import type { Spell } from '@prisma/client';

import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type { SpellMutationDeps } from '@/lib/server/battles/mutations/spell/cast-types';
import {
    interruptSpellsIn,
    knownSpellIds,
} from '@/lib/server/battles/reactions/load-reaction-spells';
import { loadSpellsFromDb } from '@/lib/server/battles/spell/load-spells-db';
import { loadSummonPool } from '@/lib/server/battles/summon-pool';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { SummonPool } from '@/lib/utils/battle/summon/ability-summons';

/** One statement for every spell of the cast: the spell, the picked one and what may answer it; a form is read once for the check and the change. */
export function castLoaders(
    {
        scene,
        participants,
    }: Pick<BattleMutationContext, 'scene' | 'participants'>,
    { spellId, pickedId, preview }: SpellRequestData
): SpellMutationDeps {
    let spells: Promise<Spell[]> | undefined;

    const pools = new Map<string, Promise<SummonPool>>();

    const read = () =>
        (spells ??= loadSpellsFromDb(
            scene.campaignId,
            [spellId, ...(pickedId ? [pickedId] : [])],
            preview ? [] : knownSpellIds(participants)
        ));

    const among = async (ids: string[]) =>
        (await read()).filter((row) => ids.includes(row.id));

    return {
        loadSpell: async (id) => (await among([id]))[0] ?? null,
        loadSpells: (_campaignId, ids) => among(ids),
        loadInterruptSpells: async (_campaignId, ids) =>
            interruptSpellsIn(await among(ids)),
        loadPool: (campaignId, request) => {
            const key = JSON.stringify(request);

            const pool = pools.get(key) ?? loadSummonPool(campaignId, request);

            pools.set(key, pool);

            return pool;
        },
    };
}
