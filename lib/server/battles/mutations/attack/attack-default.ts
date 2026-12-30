import {
    type AttackMutationDeps,
    createAttackMutation,
} from './attack-mutation';

import { loadSpellsFromDb } from '@/lib/server/battles/spell/load-spells-db';
import { loadSummonPool } from '@/lib/server/battles/summon-pool';
import { parseSystemInput } from '@/lib/server/battles/system-input';

export const serverAttackMutation = (
    deps: Omit<AttackMutationDeps, 'parseInput'> = {
        loadPool: loadSummonPool,
        loadSpells: loadSpellsFromDb,
    },
    options?: { serverRolls?: boolean }
) => createAttackMutation({ parseInput: parseSystemInput, ...deps }, options);

export const attackMutation = serverAttackMutation();
