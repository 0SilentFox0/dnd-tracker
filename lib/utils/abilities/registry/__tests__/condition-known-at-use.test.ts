import { describe, expect, it } from 'vitest';

import { conditionKnownAtUse } from '@/lib/utils/abilities/registry/condition-known-at-use';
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
