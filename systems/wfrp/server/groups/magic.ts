import type { SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import { guardWfrpKnownSpells } from '@/systems/wfrp/server/known-spells-guard';
import { MAGIC_BATTLE_ROUTES } from '@/systems/wfrp/server/magic/battle-routes';
import { SPELL_PURCHASE } from '@/systems/wfrp/server/magic/spell-purchase';
import { wfrpLearnedSpells } from '@/systems/wfrp/server/participant/learned-spells';
import {
    WFRP_UTILITY_KINDS,
    wfrpUtilityCast,
} from '@/systems/wfrp/server/utility-cast';

export const MAGIC_SERVER: Addon<SystemServer> = {
    id: 'magic',
    build: () => ({
        ext: { wfrp: { purchaseKinds: { spell: SPELL_PURCHASE } } },
        participant: { learnedSpells: [wfrpLearnedSpells] },
        battle: MAGIC_BATTLE_ROUTES,
        guardKnownSpells: guardWfrpKnownSpells,
        utilityCastKinds: WFRP_UTILITY_KINDS,
        utilityCast: wfrpUtilityCast,
    }),
};
