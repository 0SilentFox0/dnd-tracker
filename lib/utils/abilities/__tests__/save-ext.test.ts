import { describe, expect, it } from 'vitest';

import { makeEffect, makeParticipant, resolved, seq } from './fixtures';

import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { rollSave } from '@/systems/d20/rules/saves/roll-save';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const poisoned = (over: Partial<ActiveEffect> = {}) =>
    makeEffect('p', {
        type: 'condition',
        effects: [{ type: 'poisoned', value: 1 }],
        ...over,
    });

const holder = (effects: ActiveEffect[]): BattleParticipant => {
    const p = makeParticipant({ id: 't' });

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const run = (p: BattleParticipant, effect: Effect, rng: number) =>
    applyEffect({
        participants: [p],
        ability: resolved({
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [effect],
        }),
        effectIndex: 0,
        ownerId: 't',
        effect,
        targetIds: ['t'],
        event: {
            type: 'spellCast',
            phase: 'after',
            actorId: 't',
            targetIds: ['t'],
        },
        ctx: { round: 1, rng: seq(rng), rules: DEFAULT_RULES },
    });

const ids = (r: { participants: BattleParticipant[] }) =>
    r.participants[0].battleData.activeEffects.map((e) => e.id);

const cure = { ability: 'constitution' as const, dc: 15 };

describe('cureSave', () => {
    it('a state without cureSave is cleansed as before', () => {
        expect(
            ids(
                run(
                    holder([poisoned()]),
                    { kind: 'cleanse', conditions: ['poisoned'] },
                    0
                )
            )
        ).toEqual([]);
    });

    it('a failed save keeps the state, a passed one lets the cure through', () => {
        const p = holder([poisoned({ cureSave: cure })]);

        const cleanse: Effect = { kind: 'cleanse', conditions: ['poisoned'] };

        const failed = run(p, cleanse, 0);

        expect(ids(failed)).toEqual(['p']);
        expect(failed.messages).toHaveLength(1);
        expect(ids(run(p, cleanse, 0.99))).toEqual([]);
    });

    it('endEffect honours cureSave too', () => {
        const p = holder([poisoned({ cureSave: cure })]);

        const end: Effect = {
            kind: 'endEffect',
            target: 'self',
            match: { condition: 'poisoned' },
        };

        expect(ids(run(p, end, 0))).toEqual(['p']);
        expect(ids(run(p, end, 0.99))).toEqual([]);
    });

    it('applyCondition stores the save against the caster DC', () => {
        const r = run(
            holder([]),
            {
                kind: 'applyCondition',
                condition: 'poisoned',
                duration: { rounds: 10 },
                cureSave: 'constitution',
            },
            0.5
        );

        const e = r.participants[0].battleData.activeEffects[0];

        expect(e.cureSave).toMatchObject({ ability: 'constitution' });
        expect(typeof e.cureSave?.dc).toBe('number');
    });
});

describe('schemas', () => {
    it('accept cureSave and saveAdvantage.vsConditions, reject a bad ability', () => {
        expect(
            EffectSchema.safeParse({
                kind: 'applyCondition',
                condition: 'poisoned',
                duration: { rounds: 1 },
                cureSave: 'constitution',
            }).success
        ).toBe(true);
        expect(
            EffectSchema.safeParse({
                kind: 'applyCondition',
                condition: 'poisoned',
                duration: { rounds: 1 },
                cureSave: 'luck',
            }).success
        ).toBe(false);
        expect(
            EffectSchema.safeParse({
                kind: 'flag',
                flag: 'saveAdvantage',
                abilities: 'all',
                vsConditions: ['poisoned'],
            }).success
        ).toBe(true);
    });
});

describe('saveAdvantage vsConditions', () => {
    const withFlag = (vsConditions?: string[]) => {
        const p = makeParticipant({ id: 't' });

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('f', {
                        abilityEffects: [
                            {
                                kind: 'flag',
                                flag: 'saveAdvantage',
                                abilities: 'all',
                                ...(vsConditions && { vsConditions }),
                            },
                        ],
                    }),
                ],
            },
        } as BattleParticipant;
    };

    const mode = (p: BattleParticipant, conditions?: string[]) =>
        rollSave({
            target: p,
            ability: 'constitution',
            dc: 10,
            participants: [p],
            rules: DEFAULT_RULES,
            rng: seq(0.5),
            source: {
                creatureType: undefined,
                conditions: conditions ?? [],
            },
            vsSpell: false,
        }).mode;

    it('applies only to a save that applies the listed state', () => {
        const p = withFlag(['poisoned']);

        expect(mode(p, ['poisoned'])).toBe('advantage');
        expect(mode(p, ['blinded'])).toBe('normal');
        expect(mode(p)).toBe('normal');
    });

    it('a flag without vsConditions is unchanged', () => {
        expect(mode(withFlag())).toBe('advantage');
    });

    it('input.autoFail fails without a roll', () => {
        const p = makeParticipant({ id: 't' });

        const r = rollSave({
            target: p,
            ability: 'constitution',
            dc: 1,
            participants: [p],
            rules: DEFAULT_RULES,
            rng: () => {
                throw new Error('rng used');
            },
            autoFail: true,
            vsSpell: false,
            source: { creatureType: undefined, conditions: [] },
        });

        expect(r).toMatchObject({ autoFail: true, success: false });
    });
});
