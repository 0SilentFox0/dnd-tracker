import { describe, expect, it } from 'vitest';

import { getAtPath, setAtPath } from '../editor-paths';
import { validateAbilities } from '../editor-validation';

import {
    allowedEffectKinds,
    changeEffectKind,
    changeTriggerEvent,
    newEffect,
    newTrigger,
    withFreshIds,
} from '@/lib/utils/abilities/editor';
import { EFFECT_REGISTRY } from '@/lib/utils/abilities/registry/effects';
import { isSystemEffectKind } from '@/lib/utils/abilities/registry/effects/system-rows';
import { TRIGGER_REGISTRY } from '@/lib/utils/abilities/registry/triggers';
import {
    type Ability,
    AbilitySchema,
    type EffectKind,
    type TriggerEvent,
} from '@/lib/utils/abilities/schema';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { allowsOnlyAutoCheck } from '@/lib/utils/abilities/schema/effects/check-triggers';

const EVENTS = Object.keys(TRIGGER_REGISTRY) as TriggerEvent[];

const KINDS = (Object.keys(EFFECT_REGISTRY) as EffectKind[]).filter(
    (k) => !isSystemEffectKind(k)
);

describe('editor helpers', () => {
    it('newEffect валідний для кожного виду в кожному дозволеному тригері', () => {
        for (const event of EVENTS) {
            const trigger = newTrigger(event);

            for (const kind of allowedEffectKinds(trigger)) {
                if (kind === 'summon') continue;

                const a = {
                    id: 'a',
                    name: 'Т',
                    trigger,
                    effects: [newEffect(kind, trigger, 'note')],
                    ...(allowsOnlyAutoCheck(trigger) && {
                        rolls: 'auto' as const,
                    }),
                };

                expect(
                    AbilitySchema.safeParse(a).success,
                    `${event}/${kind}`
                ).toBe(true);
            }
        }
    });

    it('пасивка не пропонує нестатичні ефекти', () => {
        expect(allowedEffectKinds({ event: 'passive' })).toEqual([
            'modifyStat',
            'damageBonus',
            'flag',
            'note',
            'rollModifier',
            'wfrpTestMod',
            'wfrpCastMod',
        ]);
        expect(allowedEffectKinds({ event: 'turnStart' })).toEqual(
            KINDS.filter(
                (k) =>
                    k !== 'summon' &&
                    k !== 'maneuver' &&
                    k !== 'strikeBack' &&
                    k !== 'freeStrike'
            )
        );
        expect(allowedEffectKinds({ event: 'action' })).toEqual(
            KINDS.filter(
                (k) =>
                    k !== 'forcedAction' &&
                    k !== 'strikeBack' &&
                    k !== 'freeStrike'
            )
        );
        expect(
            allowedEffectKinds({ event: 'opportunity', on: 'any' })
        ).toContain('freeStrike');
    });

    it('changeEffectKind зберігає сумісну ціль', () => {
        const trigger = newTrigger('hit');

        const dot = newEffect('dot', trigger);

        const next = changeEffectKind(
            { ...dot, target: 'allEnemies' } as typeof dot,
            'applyCondition',
            trigger
        );

        expect(next).toMatchObject({
            kind: 'applyCondition',
            target: 'allEnemies',
        });
    });

    it('changeTriggerEvent puts an attack after the roll when there is a check', () => {
        const ability = {
            id: 'a1',
            name: 'x',
            trigger: { event: 'turnStart' },
            effects: [
                { kind: 'check', dice: '1d20', atLeast: 10, success: [] },
            ],
        } as unknown as Parameters<typeof changeTriggerEvent>[0];

        expect(changeTriggerEvent(ability, 'attack').trigger).toMatchObject({
            phase: 'after',
        });
        expect(
            changeTriggerEvent({ ...ability, effects: [] }, 'attack').trigger
        ).toMatchObject({ phase: 'before' });
    });

    it('changeTriggerEvent на пасивку прибирає ліміти й тривалості', () => {
        const a = {
            id: 'a',
            name: 'Т',
            trigger: newTrigger('hit'),
            limits: { perBattle: 1 },
            effects: [
                {
                    kind: 'modifyStat' as const,
                    stat: 'armor' as const,
                    flat: 1,
                    duration: { rounds: 1 },
                    target: 'eventTarget' as const,
                },
            ],
        };

        const p = changeTriggerEvent(a, 'passive');

        expect(p.limits).toBeUndefined();
        expect(p.effects[0]).toEqual({
            kind: 'modifyStat',
            stat: 'armor',
            flat: 1,
        });
        expect(changeTriggerEvent(p, 'hit').effects[0]).toMatchObject({
            duration: { rounds: 1 },
        });
    });

    it('setAtPath / getAtPath', () => {
        const o = { filter: { kind: 'melee' }, percent: 10 };

        const n = setAtPath(o, 'filter.kind', 'ranged');

        expect(n).toEqual({ filter: { kind: 'ranged' }, percent: 10 });
        expect(o.filter.kind).toBe('melee');
        expect(getAtPath(n, 'filter.kind')).toBe('ranged');
        expect(setAtPath(o, 'percent', undefined)).toEqual({
            filter: { kind: 'melee' },
        });
    });

    it("setAtPath прибирає порожній вкладений об'єкт після очищення останнього поля", () => {
        const o = { kind: 'dealDamage', delayIfBeyond: { feet: 30 } };

        expect(setAtPath(o, 'delayIfBeyond.feet', undefined)).toEqual({
            kind: 'dealDamage',
        });
        expect(
            setAtPath(
                { ...o, delayIfBeyond: { feet: 30, perRoundFeet: 10 } },
                'delayIfBeyond.feet',
                undefined
            )
        ).toEqual({ kind: 'dealDamage', delayIfBeyond: { perRoundFeet: 10 } });
    });

    it('validateAbilities — шляхи помилок', () => {
        const r = validateAbilities([
            {
                id: 'a1',
                name: 'Нове вміння',
                trigger: { event: 'passive' },
                effects: [{ kind: 'modifyStat', stat: 'armor', flat: 1 }],
            },
            {
                id: 'x',
                name: 'Б',
                trigger: { event: 'passive' },
                effects: [{ kind: 'heal', amount: 5 }],
            },
        ]);

        expect(r.ok).toBe(false);
        expect(Object.keys(r.errorsByPath)).toContain('1.effects.0');
    });

    it('withFreshIds — без колізій', () => {
        const base = {
            name: 'Т',
            trigger: { event: 'passive' as const },
            effects: [{ kind: 'note' as const, text: 'x' }],
        };

        const out = withFreshIds(
            [
                { id: 'a1', ...base },
                { id: 'a1', ...base },
            ],
            ['a1', 'a2']
        );

        expect(out.map((a) => a.id)).toEqual(['a3', 'a4']);
    });

    it('changeTriggerEvent: maxTargets живе лише на бонусній дії та дії, стаки не на пасивці', () => {
        const a = {
            id: 'a',
            name: 'Т',
            trigger: { event: 'bonusAction' },
            maxTargets: 3,
            stackable: true,
            maxStacks: 2,
            effects: [{ kind: 'note', text: 'x' }],
        } as Ability;

        expect(changeTriggerEvent(a, 'action')).toMatchObject({
            maxTargets: 3,
            stackable: true,
            maxStacks: 2,
        });

        const hit = changeTriggerEvent(a, 'hit');

        expect(hit.maxTargets).toBeUndefined();
        expect(hit.stackable).toBe(true);
        expect(AbilitySchema.safeParse(hit).success).toBe(true);

        const passive = changeTriggerEvent(a, 'passive');

        expect(passive).not.toHaveProperty('stackable');
        expect(passive).not.toHaveProperty('maxStacks');
        expect(AbilitySchema.safeParse(passive).success).toBe(true);
    });

    it('changeTriggerEvent: targetSide живе лише на бонусній дії та дії', () => {
        const a = {
            id: 'a',
            name: 'Т',
            trigger: { event: 'bonusAction' },
            targetSide: 'allyOrSelf',
            effects: [
                {
                    kind: 'dealDamage',
                    amount: 5,
                    target: 'eventTarget',
                },
            ],
        } as Ability;

        expect(changeTriggerEvent(a, 'action').targetSide).toBe('allyOrSelf');

        const hit = changeTriggerEvent(a, 'hit');

        expect(hit).not.toHaveProperty('targetSide');
        expect(AbilitySchema.safeParse(hit).success).toBe(true);
    });

    it("setAtPath: очищення останнього вкладеного поля прибирає порожній об'єкт-предок", () => {
        const e = { kind: 'dealDamage', delayIfBeyond: { feet: 30 } };

        expect(setAtPath(e, 'delayIfBeyond.feet', undefined)).toEqual({
            kind: 'dealDamage',
        });
        expect(
            setAtPath(
                { ...e, delayIfBeyond: { feet: 30, perRoundFeet: 10 } },
                'delayIfBeyond.feet',
                undefined
            )
        ).toEqual({ kind: 'dealDamage', delayIfBeyond: { perRoundFeet: 10 } });
    });
});

describe('newEffect when', () => {
    it('the default passes the effect schema', async () => {
        expect(
            EffectSchema.safeParse(newEffect('when', { event: 'action' }))
                .success
        ).toBe(true);
    });
});
