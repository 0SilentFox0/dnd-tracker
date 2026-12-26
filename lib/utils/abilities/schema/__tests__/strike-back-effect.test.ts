import { describe, expect, it } from 'vitest';

import {
    allowedEffectKinds,
    changeTriggerEvent,
} from '@/lib/utils/abilities/editor';
import { AbilitySchema, type Trigger } from '@/lib/utils/abilities/schema';
import { hasStrikeBack } from '@/lib/utils/abilities/schema/effects/nested-effects';

const strike = { kind: 'strikeBack', usesReaction: true };

const afterAttack: Trigger = { event: 'attack', phase: 'after', role: 'target' };

const ability = (trigger: object, effects: object[] = [strike]) => ({
    id: 'a1',
    name: 'Riposte',
    trigger,
    effects,
});

const issues = (trigger: object, effects?: object[]) =>
    AbilitySchema.safeParse(ability(trigger, effects)).error?.issues.map(
        (i) => i.message
    ) ?? [];

describe('strikeBack schema', () => {
    it('приймається після атаки, на влучанні й промаху по власнику', () => {
        for (const trigger of [
            afterAttack,
            { event: 'hit', role: 'target' },
            { event: 'miss', role: 'target' },
        ])
            expect(issues(trigger)).toEqual([]);
    });

    it('відхиляється на інших тригерах', () => {
        for (const trigger of [
            { event: 'turnStart' },
            { event: 'attack', phase: 'before', role: 'target' },
            { event: 'hit', role: 'attacker' },
            { event: 'hit', role: 'target', whose: 'ally' },
        ])
            expect(issues(trigger)).toContain(
                'abilities.validation.strikeBackTrigger'
            );
    });

    it('знаходиться всередині перевірки', () => {
        const check = {
            kind: 'check',
            dice: '1d6',
            atLeast: 4,
            success: [strike],
        };

        expect(issues(afterAttack, [check])).toEqual([]);
        expect(hasStrikeBack([check])).toBe(true);
        expect(hasStrikeBack([{ kind: 'heal' }])).toBe(false);
    });

    it('редактор пропонує його лише там, де він працює', () => {
        expect(allowedEffectKinds(afterAttack)).toContain('strikeBack');
        expect(allowedEffectKinds({ event: 'turnStart' })).not.toContain(
            'strikeBack'
        );

        const parsed = AbilitySchema.parse(ability(afterAttack));

        expect(changeTriggerEvent(parsed, 'hit').trigger).toMatchObject({
            role: 'target',
        });
        expect(changeTriggerEvent(parsed, 'attack').trigger).toMatchObject({
            phase: 'after',
            role: 'target',
        });
    });
});
