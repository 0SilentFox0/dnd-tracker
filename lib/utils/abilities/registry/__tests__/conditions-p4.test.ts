import { describe, expect, it, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { ConditionContext } from '@/lib/utils/abilities/registry/conditions';
import type { Condition } from '@/lib/utils/abilities/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

vi.mock('@/lib/utils/rules/systems', () => ({
    ruleSystemOf: () => ({
        magic: { targetHasTag: (_p: unknown, t: string) => t === 'x' },
    }),
}));

vi.resetModules();

const { evaluateCondition } = await import(
    '@/lib/utils/abilities/registry/conditions'
);

const { conditionReadsSave } = await import(
    '@/lib/utils/abilities/registry/condition-needs'
);

const rules = { system: { key: 'fake' } } as unknown as Pick<Ruleset, 'system'>;

const owner = makeParticipant({ id: 'o' });

const withTarget = (patch: (p: BattleParticipant) => void) => {
    const t = makeParticipant({ id: 't', side: ParticipantSide.ENEMY });

    patch(t);

    return t;
};

const event: AbilityEvent = {
    type: 'action',
    actorId: 'o',
    abilityKey: '',
    targetIds: ['t'],
};

const ctx = (
    target: BattleParticipant,
    extra: Partial<ConditionContext> = {}
): ConditionContext => ({
    owner,
    event,
    participants: [owner, target],
    ...extra,
});

const ev = (c: Condition, c2: ConditionContext) => evaluateCondition(c, c2);

describe('targetSize', () => {
    const t = withTarget((p) => {
        p.abilities.size = 'large';
    });

    it('checks bounds', () => {
        expect(
            ev({ type: 'targetSize', who: 'eventTarget', min: 'large' }, ctx(t))
        ).toBe(true);
        expect(
            ev({ type: 'targetSize', who: 'eventTarget', max: 'medium' }, ctx(t))
        ).toBe(false);
    });

    it('works under not', () => {
        expect(
            ev(
                {
                    type: 'not',
                    condition: {
                        type: 'targetSize',
                        who: 'eventTarget',
                        max: 'medium',
                    },
                },
                ctx(t)
            )
        ).toBe(true);
    });
});

describe('targetHasTag', () => {
    const t = withTarget(() => {});

    const c: Condition = {
        type: 'targetHasTag',
        who: 'eventTarget',
        tags: ['x'],
    };

    it('is false without rules', () => {
        expect(ev(c, ctx(t))).toBe(false);
    });

    it('uses the system tag matcher', () => {
        expect(ev(c, ctx(t, { rules }))).toBe(true);
        expect(ev({ ...c, tags: ['y'] }, ctx(t, { rules }))).toBe(false);
    });
});

describe('saveResult', () => {
    const t = withTarget(() => {});

    const fail5: Condition = { type: 'saveResult', result: 'fail', byAtLeast: 5 };

    it('is false outside a save', () => {
        expect(ev({ type: 'saveResult', result: 'fail' }, ctx(t))).toBe(false);
    });

    it('fail byAtLeast uses the margin', () => {
        expect(
            ev(fail5, ctx(t, { save: { success: false, margin: -5 } }))
        ).toBe(true);
        expect(
            ev(fail5, ctx(t, { save: { success: false, margin: -4 } }))
        ).toBe(false);
    });

    it('success at margin 0', () => {
        expect(
            ev(
                { type: 'saveResult', result: 'success' },
                ctx(t, { save: { success: true, margin: 0 } })
            )
        ).toBe(true);
    });

    it('conditionReadsSave sees nested saveResult', () => {
        expect(
            conditionReadsSave({
                type: 'all',
                conditions: [
                    { type: 'notMoved' },
                    { type: 'not', condition: fail5 },
                ],
            })
        ).toBe(true);
        expect(conditionReadsSave({ type: 'notMoved' })).toBe(false);
    });
});

describe('onTerrain', () => {
    const t = withTarget((p) => {
        p.battleData.position = { x: 1, y: 1 };
        p.combatStats.gridSize = 2;
    });

    const c: Condition = {
        type: 'onTerrain',
        who: 'eventTarget',
        kind: 'difficult',
    };

    const map = {
        gridType: 'square',
        terrain: { '2:2': { kind: 'difficult' } },
    } as unknown as BattleMapConfig;

    it('is false without a map', () => {
        expect(ev(c, ctx(t))).toBe(false);
    });

    it('is true when one footprint cell matches', () => {
        expect(ev(c, ctx(t, { map }))).toBe(true);
        expect(ev({ ...c, kind: 'hazard' }, ctx(t, { map }))).toBe(false);
    });
});

describe('regression', () => {
    it('hpAtMost and targetCreatureType ignore the new context', () => {
        const t = withTarget((p) => {
            p.combatStats.currentHp = 5;
            p.abilities.creatureType = 'undead';
        });

        const c = ctx(t, { rules, map: null });

        expect(
            ev({ type: 'hpAtMost', who: 'eventTarget', amount: 5 }, c)
        ).toBe(true);
        expect(ev({ type: 'targetCreatureType', types: ['undead'] }, c)).toBe(
            true
        );
    });
});

describe('targetCreatureType who', () => {
    const t = withTarget((p) => {
        p.abilities.creatureType = 'humanoid';
    });

    const foe = makeParticipant({ id: 'f', side: ParticipantSide.ENEMY });

    foe.abilities.creatureType = 'Fiend';

    const hit: AbilityEvent = {
        type: 'action',
        actorId: 'f',
        abilityKey: '',
        targetIds: ['o'],
    };

    it('reads the event actor when who is eventActor', () => {
        const c = { ...ctx(t), event: hit, participants: [owner, t, foe] };

        const on = (who?: 'eventActor') =>
            ev({ type: 'targetCreatureType', types: ['fiend'], who }, c);

        expect(on('eventActor')).toBe(true);
        expect(on()).toBe(false);
    });
});

describe('targetHasCondition bySelf', () => {
    const held = (sourceId: string) =>
        withTarget((p) => {
            p.battleData.activeEffects = [
                {
                    id: 'g',
                    name: 'grappled',
                    type: 'condition',
                    duration: 1,
                    appliedAt: { round: 1, timestamp: new Date(0) },
                    effects: [{ type: 'grappled', value: 1 }],
                    source: { participantId: sourceId, name: sourceId },
                },
            ];
        });

    it('requires the condition to come from the owner', () => {
        const c: Condition = {
            type: 'targetHasCondition',
            condition: 'grappled',
            bySelf: true,
        };

        expect(ev(c, ctx(held('o')))).toBe(true);
        expect(ev(c, ctx(held('someone')))).toBe(false);
        expect(ev({ ...c, bySelf: undefined }, ctx(held('someone')))).toBe(true);
    });
});
