import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import { resolveCheck } from '@/lib/utils/battle/checks/resolve';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { pendingSlot } from '@/systems/morale/__tests__/pending';
import { checkMorale } from '@/systems/morale/rules/check/check';
import { MORALE } from '@/systems/morale/rules/participant-ext';
import { moraleGate } from '@/systems/morale/rules/turn/gate';
import type { BattleParticipant } from '@/types/battle';

type Outcome = 'extra' | 'skip' | 'none';

const MORALE_VALUES = [-3, -2, -1, 0, 1, 2, 3];

const D10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Only generic blocks: a check against a formula variable and two effects */
const moraleMechanic = (id: string, check: object): CustomMechanic =>
    CustomMechanicSchema.parse({
        id,
        name: id,
        enabled: true,
        appliesTo: 'heroes',
        ability: {
            id,
            name: id,
            trigger: { event: 'turnStart' },
            effects: [
                {
                    kind: 'check',
                    dice: '1d10',
                    bonus: { formula: 'morale' },
                    ...check,
                },
            ],
        },
    });

const MECHANICS = [
    moraleMechanic('courage', {
        atLeast: 11,
        success: [{ kind: 'extraTurn' }],
    }),
    moraleMechanic('panic', {
        atLeast: 1,
        success: [],
        failure: [{ kind: 'forcedAction', action: 'halt' }],
    }),
];

const rulesOf = (modules: string[], list: CustomMechanic[]) =>
    ({
        ...DEFAULT_RULES,
        system: { key: 'd20', modules },
        customMechanics: { list },
    }) as Ruleset;

const WITH_MODULE = rulesOf(['morale'], []);

const order = (morale: number, rules: Ruleset) => [
    makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY }),
    MORALE.with(
        makeParticipant({
            id: 'hero',
            abilities: mechanicAbilities(rules, 'heroes'),
        }),
        { value: morale }
    ),
];

const scene = () => context().scene;

const heroOf = (ps: BattleParticipant[]) => ps[1];

const merged = (
    at: ReturnType<typeof scene>,
    patch: Partial<NonNullable<ReturnType<typeof advanceTurn>['scene']>> = {}
): ReturnType<typeof scene> => {
    const next = { ...at, ...patch };

    return { ...next, sceneState: next.sceneState ?? undefined };
};

const advance = (
    participants: BattleParticipant[],
    at: ReturnType<typeof scene>,
    rules: Ruleset
) => {
    const out = advanceTurn({
        participants,
        pending: [],
        scene: at,
        rules,
        rng: () => 0.5,
    });

    return { participants: out.participants, scene: merged(at, out.scene) };
};

/** Turns the hero still takes in round 1, starting from the one now open */
function turnsLeft(
    state: ReturnType<typeof advance>,
    rules: Ruleset,
    canAct: () => boolean
): number {
    let turns = 0;

    let at = state;

    for (let i = 0; i < 5 && at.scene.round === 1; i++) {
        if (at.scene.turnIndex === 1 && canAct()) turns++;

        at = advance(at.participants, at.scene, rules);
    }

    return turns;
}

const outcomeOf = (turns: number): Outcome =>
    turns === 2 ? 'extra' : turns === 0 ? 'skip' : 'none';

function byModule(morale: number, d10Roll: number) {
    const rules = WITH_MODULE;

    const start = advance(order(morale, rules), scene(), rules);

    const moraleResult = checkMorale(
        heroOf(start.participants),
        d10Roll,
        start.participants
    );

    const sceneState = pendingSlot({
        participantId: 'hero',
        d10Roll,
        moraleResult,
    });

    const rolled = { ...start, scene: { ...start.scene, sceneState } };

    // a panicking actor keeps the turn but the module's gate refuses every act in it
    const panics = !!moraleGate(
        { participants: rolled.participants, scene: rolled.scene, rules },
        'hero',
        { phase: 'act', skipCheck: true }
    );

    const after = advance(rolled.participants, rolled.scene, rules);

    const turns =
        (panics ? 0 : 1) + turnsLeft(after, rules, () => true);

    return {
        outcome: outcomeOf(turns),
        reactionSpent: heroOf(after.participants).actionFlags.hasUsedReaction,
    };
}

/** The queue is answered with the same die, as a person would, then the held turn goes on */
function byMechanic(morale: number, d10Roll: number, modules: string[]) {
    const rules = rulesOf(modules, MECHANICS);

    const start = advance(order(morale, rules), scene(), rules);

    let participants = start.participants;

    const checks = openChecksOf(heroOf(participants));

    expect(checks).toHaveLength(MECHANICS.length);

    for (const check of checks)
        participants = resolveCheck(
            participants,
            'hero',
            check.id,
            [d10Roll],
            { round: 1, rng: () => 0.5, rules },
            { auto: false }
        ).participants;

    const base = context();

    const settled = settleCheckPause(
        {
            ...base,
            scene: start.scene,
            meta: { ...base.meta, rules },
            participants: start.participants,
        },
        { participants, pending: [], events: [] },
        () => 0.5
    );

    const after = {
        participants: settled.participants,
        scene: merged(start.scene, settled.scene),
    };

    return {
        outcome: outcomeOf(turnsLeft(after, rules, () => true)),
        reactionSpent: heroOf(after.participants).actionFlags.hasUsedReaction,
    };
}

const CASES = MORALE_VALUES.flatMap((morale) =>
    D10.map((d10) => [morale, d10] as const)
);

describe.each([
    ['the module is off', [] as string[]],
    ['the module is on', ['morale']],
])('morale built from generic blocks, %s', (_label, modules) => {
    it.each(CASES)(
        'morale %i, d10 %i: the same turn as checkMorale',
        (morale, d10) => {
            const expected = checkMorale(order(morale, WITH_MODULE)[1], d10);

            const outcome: Outcome = expected.hasExtraTurn
                ? 'extra'
                : expected.shouldSkipTurn
                  ? 'skip'
                  : 'none';

            expect(byModule(morale, d10).outcome).toBe(outcome);
            expect(byMechanic(morale, d10, modules).outcome).toBe(outcome);
        }
    );
});

describe('deliberate differences from the module', () => {
    // also: no `moraleCheck` event, own log lines, no `moraleChance` bonus, two rolls instead of one
    it('panic also spends the reaction, `halt` does not', () => {
        expect(byModule(-3, 1)).toEqual({
            outcome: 'skip',
            reactionSpent: true,
        });
        expect(byMechanic(-3, 1, [])).toEqual({
            outcome: 'skip',
            reactionSpent: false,
        });
    });

    it('asks for two rolls even when morale is 0', () => {
        const rules = rulesOf([], MECHANICS);

        const start = advance(order(0, rules), scene(), rules);

        expect(openChecksOf(heroOf(start.participants))).toHaveLength(2);
    });
});
