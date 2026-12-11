import { describe, expect, it } from 'vitest';

import {
    conditionKnownAtUse,
    selfHpConditionMet,
} from '@/lib/utils/abilities/registry/condition-known-at-use';
import type { Condition } from '@/lib/utils/abilities/schema';

const light = {
    type: 'inLight',
    who: 'self',
    level: 'dim',
} as unknown as Condition;

describe('conditionKnownAtUse', () => {
    it('keeps a bare light condition', () => {
        expect(conditionKnownAtUse(light)).toBe(light);
    });

    it('drops event-bound parts of an all', () => {
        const melee = { type: 'attackKind', kind: 'melee' } as unknown as Condition;

        expect(
            conditionKnownAtUse({ type: 'all', conditions: [light, melee] })
        ).toEqual({ type: 'all', conditions: [light] });
    });

    it('ignores a mixed any or an event-only condition', () => {
        expect(
            conditionKnownAtUse({ type: 'any', conditions: [light, { type: 'attackKind', kind: 'melee' } as never] })
        ).toBeUndefined();
        expect(
            conditionKnownAtUse({ type: 'attackKind', kind: 'melee' } as never)
        ).toBeUndefined();
    });
});

describe('conditionKnownAtUse any of states', () => {
    it('keeps an any whose members are all state-based', () => {
        const c = { type: 'any', conditions: [light, light] } as Condition;

        expect(conditionKnownAtUse(c)).toBe(c);
    });
});

describe('conditionKnownAtUse self HP', () => {
    const hp = { type: 'hpAbove', who: 'self', percent: 11 } as Condition;

    it('keeps a self HP condition, alone or inside an all', () => {
        expect(conditionKnownAtUse(hp)).toBe(hp);
        expect(
            conditionKnownAtUse({
                type: 'all',
                conditions: [hp, { type: 'attackKind', kind: 'melee' } as never],
            })
        ).toEqual({ type: 'all', conditions: [hp] });
    });

    it('ignores an HP condition on another subject', () => {
        expect(
            conditionKnownAtUse({
                type: 'hpBelow',
                who: 'eventTarget',
                percent: 50,
            })
        ).toBeUndefined();
    });

    it('selfHpConditionMet evaluates hpAbove, hpBelow and hpAtMost against the owner', () => {
        const owner = (hpNow: number) =>
            ({ combatStats: { currentHp: hpNow, maxHp: 100 } }) as never;

        const met = (c: Condition, hpNow: number) =>
            selfHpConditionMet({ condition: c }, owner(hpNow));

        expect(met(hp, 10)).toBe(false);
        expect(met(hp, 11)).toBe(true);
        expect(met({ type: 'hpBelow', who: 'self', percent: 50 }, 51)).toBe(false);
        expect(met({ type: 'hpBelow', who: 'self', percent: 50 }, 50)).toBe(true);
        expect(met({ type: 'hpAtMost', who: 'self', amount: 5 }, 6)).toBe(false);
        expect(met({ type: 'hpAtMost', who: 'self', amount: 5 }, 5)).toBe(true);
        expect(selfHpConditionMet({}, owner(1))).toBe(true);
    });
});
