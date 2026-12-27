import type { ReadyMechanicId } from './ids';

import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { ReadyScaleId } from '@/lib/utils/rules/scales/ready/ids';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

type BattleData = BattleParticipant['battleData'];

export interface ReadyMechanic {
    /** The module this mechanic takes over: its id in `system.modules` and the path of its on/off switch */
    replaces?: { module: string; switchedBy: `actions.${string}` };
    /** The ready scale it comes with: seeded, added and taken over together with it */
    scale?: ReadyScaleId;
    build(rules: Ruleset): CustomMechanic;
    /** What the battle data keeps of that module's state (its `ext` entry) in a battle started with it */
    takeOver?(moduleState: unknown, data: BattleData): Partial<BattleData>;
}

const scaleIdOf = (rules: Ruleset, ready: ReadyScaleId) =>
    rules.scales.list.find((s) => s.ready === ready)?.id ?? ready;

/** A turn-start check of the courage scale; `name` stays empty as in every ready mechanic */
function courageMechanic(
    id: 'courage' | 'panic',
    condition: object,
    check: object
): CustomMechanic {
    return CustomMechanicSchema.parse({
        id,
        ready: id,
        name: '',
        enabled: true,
        appliesTo: 'all',
        ability: {
            id,
            name: id,
            trigger: { event: 'turnStart' },
            condition: {
                type: 'all',
                conditions: [{ type: 'freeTurn', unspent: true }, condition],
            },
            rolls: 'player',
            effects: [{ kind: 'check', dice: '1d10', ...check }],
        },
    });
}

export const READY_MECHANICS: Record<ReadyMechanicId, ReadyMechanic> = {
    courage: {
        scale: 'courage',
        build: (rules) => {
            const scale = scaleIdOf(rules, 'courage');

            return courageMechanic(
                'courage',
                { type: 'scaleAtLeast', who: 'self', scale, value: 1 },
                {
                    scale,
                    bonus: {
                        formula: `scale_${scale} + floor(scale_${scale}_chance / 10)`,
                    },
                    atLeast: 11,
                    success: [{ kind: 'extraTurn' }],
                }
            );
        },
    },
    panic: {
        scale: 'courage',
        build: (rules) => {
            const scale = scaleIdOf(rules, 'courage');

            return courageMechanic(
                'panic',
                {
                    type: 'not',
                    condition: {
                        type: 'scaleAtLeast',
                        who: 'self',
                        scale,
                        value: 0,
                    },
                },
                {
                    scale,
                    bonus: { formula: `scale_${scale}` },
                    atLeast: 1,
                    success: [],
                    failure: [
                        {
                            kind: 'forcedAction',
                            action: 'halt',
                            spendReaction: true,
                        },
                    ],
                }
            );
        },
    },
    counterBlow: {
        replaces: {
            module: 'retaliation',
            switchedBy: 'actions.retaliation',
        },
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
    opportunity: {
        replaces: {
            module: 'opportunity',
            switchedBy: 'actions.opportunityAttacks',
        },
        build: () =>
            CustomMechanicSchema.parse({
                id: 'opportunity',
                ready: 'opportunity',
                name: '',
                enabled: true,
                appliesTo: 'all',
                ability: {
                    id: 'opportunity',
                    name: 'opportunity',
                    trigger: { event: 'opportunity', on: 'any' },
                    rolls: 'auto',
                    effects: [{ kind: 'freeStrike', usesReaction: true }],
                },
            }),
    },
};
