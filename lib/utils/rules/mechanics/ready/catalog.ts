import type { ReadyMechanicId } from './ids';

import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';

export interface ReadyMechanic {
    /** The module this mechanic takes over: its id in `system.modules` and its switch in `actions` */
    replaces: string;
    build(rules: Ruleset): CustomMechanic;
}

export const READY_MECHANICS: Record<ReadyMechanicId, ReadyMechanic> = {
    counterBlow: {
        replaces: 'retaliation',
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
