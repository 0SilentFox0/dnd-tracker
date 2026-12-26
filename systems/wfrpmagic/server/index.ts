import type { SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { MAGIC_BATTLE_ROUTES } from '@/systems/wfrpmagic/server/battle-routes';
import { guardWfrpKnownSpells } from '@/systems/wfrpmagic/server/known-spells-guard';
import { wfrpLearnedSpells } from '@/systems/wfrpmagic/server/learned-spells';
import { SPELL_PURCHASE } from '@/systems/wfrpmagic/server/spell-purchase';
import {
    WFRP_UTILITY_KINDS,
    wfrpUtilityCast,
} from '@/systems/wfrpmagic/server/utility-cast';

export const WFRPMAGIC_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    ext: { wfrp: { purchaseKinds: { spell: SPELL_PURCHASE } } },
    participant: { learnedSpells: [wfrpLearnedSpells] },
    battle: MAGIC_BATTLE_ROUTES,
    guardKnownSpells: guardWfrpKnownSpells,
    utilityCastKinds: WFRP_UTILITY_KINDS,
    utilityCast: wfrpUtilityCast,
}));
