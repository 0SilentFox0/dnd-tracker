import { describe, expect, it } from 'vitest';

import { AbilitySchema, parseAbilities } from '@/lib/utils/abilities/schema';

const base = { id: 'a1', name: 'Лють' };

describe('AbilitySchema', () => {
    it('приймає пасивку з бонусом шкоди', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'passive' },
            effects: [
                { kind: 'damageBonus', filter: { kind: 'melee' }, percent: 10 },
            ],
        });

        expect(r.success).toBe(true);
    });

    it('пасивка не може мати лімітів і нестатичних ефектів', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'passive' },
            limits: { perBattle: 1 },
            effects: [{ kind: 'heal', amount: 5 }],
        });

        expect(r.success).toBe(false);
        expect(r.error?.issues.map((i) => i.path.join('.'))).toEqual(
            expect.arrayContaining(['limits', 'effects.0'])
        );
    });

    it('запечений стат — лише в пасивці і без умови', () => {
        const timed = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'hit', role: 'attacker' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'maxHp',
                    flat: 5,
                    duration: { rounds: 2 },
                },
            ],
        });

        const conditional = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'passive' },
            condition: { type: 'hpBelow', who: 'self', percent: 50 },
            effects: [{ kind: 'modifyStat', stat: 'maxHp', flat: 5 }],
        });

        expect(timed.success).toBe(false);
        expect(conditional.success).toBe(false);
    });

    it('issues carry a message key and params', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'maxHp',
                    flat: 5,
                    target: 'nearbyAllies',
                },
            ],
        });

        expect(r.error?.issues).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    message: 'abilities.validation.bakedStatArea',
                    params: { stat: 'maxHp' },
                }),
            ])
        );
    });

    it('статичний ефект без duration дозволений лише у фазі before', () => {
        const before = AbilitySchema.safeParse({
            ...base,
            trigger: {
                event: 'attack',
                phase: 'before',
                role: 'attacker',
                attackKind: 'ranged',
            },
            effects: [
                { kind: 'flag', flag: 'advantage', attackKind: 'ranged' },
            ],
        });

        const hit = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'hit', role: 'attacker' },
            effects: [{ kind: 'flag', flag: 'advantage', attackKind: 'all' }],
        });

        expect(before.success).toBe(true);
        expect(hit.success).toBe(false);
    });

    it('dot вимагає duration, randomOf не вкладається', () => {
        expect(
            AbilitySchema.safeParse({
                ...base,
                trigger: { event: 'hit', role: 'attacker' },
                effects: [
                    { kind: 'dot', damagePerRound: '1d4', damageType: 'bleed' },
                ],
            }).success
        ).toBe(false);
        expect(
            AbilitySchema.safeParse({
                ...base,
                trigger: { event: 'hit', role: 'attacker' },
                effects: [
                    {
                        kind: 'randomOf',
                        options: [
                            { kind: 'randomOf', options: [] },
                            { kind: 'heal', amount: 1 },
                        ],
                    },
                ],
            }).success
        ).toBe(false);
    });

    it('рекурсивні умови', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'turnStart' },
            condition: {
                type: 'any',
                conditions: [
                    { type: 'hpBelow', who: 'anyAlly', percent: 15 },
                    {
                        type: 'all',
                        conditions: [{ type: 'attackKind', kind: 'magic' }],
                    },
                ],
            },
            effects: [{ kind: 'heal', amount: '2d4', target: 'allAllies' }],
        });

        expect(r.success).toBe(true);
    });

    it('parseAbilities: null для null і для невалідних даних', () => {
        expect(parseAbilities(null)).toBeNull();
        expect(parseAbilities([{ id: 'x' }])).toBeNull();
        expect(parseAbilities([])).toEqual([]);
    });
});

describe('counterAttack', () => {
    it('magic відкидається: заклинання відсічі не викликають', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'flag',
                    flag: 'counterAttack',
                    attackKinds: ['melee', 'magic'],
                    bonusPercent: 15,
                },
            ],
        });

        expect(r.success).toBe(true);
        expect(r.success && r.data.effects[0]).toEqual({
            kind: 'flag',
            flag: 'counterAttack',
            attackKinds: ['melee'],
            bonusPercent: 15,
        });
    });

    it('збережене лише magic не губить вміння: лишається бонус без розширення на дальні', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'flag',
                    flag: 'counterAttack',
                    attackKinds: ['magic'],
                    bonusPercent: 10,
                },
            ],
        });

        expect(r.success && r.data.effects[0]).toMatchObject({
            attackKinds: [],
            bonusPercent: 10,
        });
    });
});

describe('rest trigger', () => {
    const base = {
        id: 'r',
        name: 'Rest',
        trigger: { event: 'rest' as const },
    };

    const issues = (effect: unknown) => {
        const r = AbilitySchema.safeParse({ ...base, effects: [effect] });

        return r.success ? [] : r.error.issues.map((i) => i.message);
    };

    it('defaults kind to any and allows temp HP on all allies', () => {
        const r = AbilitySchema.parse({
            ...base,
            effects: [{ kind: 'tempHp', amount: 5, target: 'allAllies' }],
            maxTargets: 6,
        });

        expect(r.trigger).toEqual({ event: 'rest', kind: 'any' });
    });

    it('rejects limits on a rest ability', () => {
        const r = AbilitySchema.safeParse({
            ...base,
            limits: { perBattle: 1 },
            effects: [{ kind: 'tempHp', amount: 3 }],
        });

        expect(r.success ? [] : r.error.issues.map((i) => i.message)).toContain(
            'abilities.validation.restLimits'
        );
    });

    it('rejects damage, event targets and leveled slot restore', () => {
        const msg = 'abilities.validation.restEffects';

        expect(issues({ kind: 'dealDamage', amount: 3 })).toContain(msg);
        expect(
            issues({ kind: 'tempHp', amount: 3, target: 'eventTarget' })
        ).toContain(msg);
        expect(
            issues({ kind: 'restoreSpellSlot', count: 1, level: 'cast' })
        ).toContain(msg);
    });
});

describe('targetSide', () => {
    const offering = {
        id: 'o',
        name: 'O',
        trigger: { event: 'bonusAction' as const },
        targetSide: 'ally' as const,
        effects: [
            { kind: 'dealDamage', amount: 5, target: 'eventTarget' },
        ],
    };

    const messages = (a: unknown) => {
        const r = AbilitySchema.safeParse(a);

        return r.success ? [] : r.error.issues.map((i) => i.message);
    };

    it('accepts ally, enemy, any and allyOrSelf on a button ability aimed at the event target', () => {
        for (const targetSide of ['ally', 'enemy', 'any', 'allyOrSelf'])
            expect(messages({ ...offering, targetSide })).toEqual([]);
    });

    it('rejects an unknown side and a non-button trigger', () => {
        expect(messages({ ...offering, targetSide: 'self' })).not.toEqual([]);
        expect(
            messages({ ...offering, trigger: { event: 'turnStart' } })
        ).toContain('abilities.validation.maxTargetsTrigger');
        expect(messages({ ...offering, trigger: { event: 'rest' } })).toContain(
            'abilities.validation.maxTargetsTrigger'
        );
    });
});
