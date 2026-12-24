import { defineAddon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { WFRP_MAGIC } from '@/systems/wfrpmagic/rules';
import { wfrpChannelUpkeep } from '@/systems/wfrpmagic/rules/channel-loss';
import {
    conditionShock,
    wfrpLoseChannelled,
} from '@/systems/wfrpmagic/rules/lose-channelled';
import { wfrpResetMagicState } from '@/systems/wfrpmagic/rules/reset-state';
import { MAGIC, redactMagicSlot } from '@/systems/wfrpmagic/rules/state';
import { assertCast } from '@/systems/wfrpmagic/rules/war-wizard';

export const WFRPMAGIC_MODULE = defineAddon<RuleSystemDefinition>(
    ({ magic }) => ({
        ext: {
            wfrp: {
                combat: {
                    assertAction: [assertCast],
                    conditionGained: [conditionShock],
                },
                tableSlots: ['miscastMinor', 'miscastMajor', 'wrath'],
            },
        },
        participant: {
            upgradeState: [MAGIC.upgrade],
            redactSlot: [redactMagicSlot],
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
    })
);
