import { WFRP_MAGIC } from '../magic';
import { wfrpChannelUpkeep } from '../magic/channel-loss';
import {
    conditionShock,
    wfrpLoseChannelled,
} from '../magic/lose-channelled';
import { wfrpResetMagicState } from '../magic/reset-state';
import { assertCast } from '../magic/war-wizard';

import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const MAGIC_GROUP: Addon<RuleSystemDefinition> = {
    id: 'magic',
    claims: ['magic', 'spells'],
    build: ({ magic }) => ({
        ext: {
            wfrp: {
                combat: {
                    assertAction: [assertCast],
                    conditionGained: [conditionShock],
                },
            },
        },
        magic: { ...magic, ...WFRP_MAGIC },
        spells: true,
        combat: {
            onDamaged: [wfrpLoseChannelled],
            turn: {
                resetState: [wfrpResetMagicState],
                onTurnEnd: [wfrpChannelUpkeep],
            },
        },
    }),
};
