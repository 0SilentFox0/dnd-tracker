import type { ReadyMechanicId } from './ids';

import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

export interface ReadyMechanic {
    /** The module this mechanic takes over: its id in `system.modules` and its switch in `actions` */
    replaces: string;
    build(rules: Ruleset): CustomMechanic;
    /** What the battle data keeps of that module's state (its `ext` entry) in a battle started with it */
    takeOver(moduleState: unknown, data: BattleData): Partial<BattleData>;
}

export const READY_MECHANICS: Record<ReadyMechanicId, ReadyMechanic> = {
    counterBlow: {
        replaces: 'retaliation',
        takeOver: (state, { strikeBacks = 0 }) =>
            isRecord(state) && typeof state.used === 'number' && state.used > 0
                ? { strikeBacks: Math.max(strikeBacks, state.used) }
                : {},
        build: () =>
            CustomMechanicSchema.parse({
                id: 'counter-blow',
                ready: 'counterBlow',
                // empty until the DM renames it: screens and logs translate `rules.readyMechanics.<id>`
                name: '',
                enabled: true,
                appliesTo: 'all',
                ability: {
                    id: 'counterBlow',
                    name: 'counterBlow',
                    trigger: {
                        event: 'attack',
                        phase: 'after',
                        role: 'target',
                    },
                    rolls: 'auto',
                    effects: [{ kind: 'strikeBack', usesReaction: true }],
                },
            }),
    },
};
