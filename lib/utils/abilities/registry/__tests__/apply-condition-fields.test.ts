import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { dropBreakOnDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { type Effect, EffectSchema } from '@/lib/utils/abilities/schema';
import { spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const base = {
    kind: 'applyCondition',
    condition: 'grappled',
    duration: { rounds: 2 },
    target: 'eventTarget',
};

const parse = (extra: Record<string, unknown>) =>
    EffectSchema.safeParse({ ...base, ...extra });

function apply(extra: Record<string, unknown>, target?: BattleParticipant) {
    const effect = { ...base, ...extra } as Effect;

    const t = target ?? makeParticipant({ id: 't', side: ParticipantSide.ENEMY });

    const ability = resolved({
        trigger: { event: 'hit', role: 'attacker' },
        effects: [effect],
    });

    const owner = makeParticipant({ id: 'o' });

    const result = applyEffect({
        participants: [owner, t],
        ability,
        effectIndex: 0,
        ownerId: 'o',
        effect,
        targetIds: ['t'],
        event: {
            type: 'hit',
            actorId: 'o',
            targetId: 't',
            attackKind: 'melee',
            damage: 5,
        },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    });

    return {
        effects: result.participants.filter((p) => p.basicInfo.id === 't')[0]
            .battleData.activeEffects,
        dc: spellSaveDc(DEFAULT_RULES, owner),
    };
}

describe('ApplyConditionSchema new fields', () => {
    it('accepts the legacy row unchanged', () => {
        expect(
            parse({
                escapeDc: true,
                breakOnDamage: true,
                saveEnds: { ability: 'wisdom' },
            }).success
        ).toBe(true);
    });

    it('accepts the new fields', () => {
        expect(parse({ escapeDc: 14 }).success).toBe(true);
        expect(
            parse({ breakOnDamage: true, breakOnDamageFrom: 'sourceSide' })
                .success
        ).toBe(true);
        expect(parse({ endsOn: ['allyHelp'] }).success).toBe(true);
        expect(
            parse({
                saveEnds: {
                    ability: 'constitution',
                    tally: {
                        successes: 3,
                        failures: 3,
                        onFail: [{ condition: 'petrified' }],
                    },
                },
            }).success
        ).toBe(true);
    });

    it('rejects out-of-range values', () => {
        expect(parse({ escapeDc: 3 }).success).toBe(false);
        expect(parse({ endsOn: ['ownAttack'] }).success).toBe(false);
        expect(
            parse({
                saveEnds: {
                    ability: 'wisdom',
                    tally: { successes: 0, failures: 3 },
                },
            }).success
        ).toBe(false);
        expect(
            parse({
                saveEnds: {
                    ability: 'wisdom',
                    tally: {
                        successes: 3,
                        failures: 3,
                        onFail: [
                            { condition: 'poisoned' },
                            { condition: 'petrified' },
                            { condition: 'blinded' },
                        ],
                    },
                },
            }).success
        ).toBe(false);
    });
});

describe('applyCondition field transfer', () => {
    it('keeps breakOnDamage and breakOnDamageFrom on a standard condition', () => {
        const { effects } = apply({
            condition: 'charmed',
            breakOnDamage: true,
            breakOnDamageFrom: 'sourceSide',
        });

        expect(effects[0].breakOnDamage).toBe(true);
        expect(effects[0].breakOnDamageFrom).toBe('sourceSide');
    });

    it('keeps breakOnDamage on a standard condition without breakOnDamageFrom', () => {
        const { effects } = apply({
            condition: 'frightened',
            breakOnDamage: true,
        });

        expect(effects[0].breakOnDamage).toBe(true);
        expect(effects[0].breakOnDamageFrom).toBeUndefined();
    });

    it('numeric escapeDc is used as is', () => {
        expect(apply({ escapeDc: 14 }).effects[0].escapeDc).toBe(14);
        expect(
            apply({ condition: 'restrained', escapeDc: 13 }).effects[0].escapeDc
        ).toBe(13);
    });

    it('escapeDc true uses the caster spell DC', () => {
        const { effects, dc } = apply({ escapeDc: true });

        expect(effects[0].escapeDc).toBe(dc);
    });

    it('saveEnds tally is stored with the caster DC', () => {
        const tally = {
            successes: 3,
            failures: 3,
            onFail: [{ condition: 'petrified' }],
        };

        const { effects, dc } = apply({
            condition: 'restrained',
            saveEnds: { ability: 'constitution', tally },
        });

        expect(effects[0].saveEnds).toEqual({
            ability: 'constitution',
            dc,
            tally,
        });
    });

    it('mechanical condition carries endsOn and breakOnDamageFrom', () => {
        const { effects } = apply({
            condition: 'skip_action',
            endsOn: ['allyHelp'],
            breakOnDamage: true,
            breakOnDamageFrom: 'sourceSide',
        });

        expect(effects[0].endsOn).toEqual(['allyHelp']);
        expect(effects[0].breakOnDamageFrom).toBe('sourceSide');
    });

    it('immune target gets no effect and no fields', () => {
        const immune = makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
            abilities: [
                resolved(
                    {
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'flag',
                                flag: 'conditionImmunity',
                                conditions: 'all',
                            },
                        ],
                    },
                    { id: 'imm' }
                ),
            ],
        });

        expect(
            apply({ escapeDc: 14, endsOn: ['allyHelp'] }, immune).effects
        ).toHaveLength(0);
    });
});

describe('dropBreakOnDamage', () => {
    it('removes plain breakOnDamage but keeps sourceSide ones', () => {
        const { effects: plain } = apply({
            condition: 'charmed',
            breakOnDamage: true,
        });

        const { effects: side } = apply({
            condition: 'charmed',
            breakOnDamage: true,
            breakOnDamageFrom: 'sourceSide',
        });

        const withEffects = (list: typeof plain) => {
            const p = makeParticipant({ id: 'x' });

            return {
                ...p,
                battleData: { ...p.battleData, activeEffects: list },
            };
        };

        expect(
            dropBreakOnDamage(withEffects(plain), 5).battleData.activeEffects
        ).toHaveLength(0);
        expect(
            dropBreakOnDamage(withEffects(side), 5).battleData.activeEffects
        ).toHaveLength(1);
    });
});
