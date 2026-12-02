import { afterEach, describe, expect, it } from 'vitest';

import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { PASSIVE_LIMIT_KINDS } from '@/lib/utils/abilities/schema/passive-limits';

const base = (effects: unknown[]) => ({
    id: 'a1',
    name: 'X',
    trigger: { event: 'passive' },
    limits: { perTurn: 1 },
    effects,
});

const messages = (effects: unknown[]) =>
    AbilitySchema.safeParse(base(effects)).error?.issues.map((i) => i.message);

afterEach(() => PASSIVE_LIMIT_KINDS.delete('note'));

describe('passive limits', () => {
    it('rejects limits with modifyStat', () => {
        expect(
            messages([{ kind: 'modifyStat', stat: 'attackBonus', flat: 1 }])
        ).toEqual(['abilities.validation.passiveNoLimits']);
    });

    it('accepts limits when every effect kind is limitable', () => {
        PASSIVE_LIMIT_KINDS.add('note');

        expect(messages([{ kind: 'note', text: 'x' }])).toBeUndefined();
    });

    it('rejects a mix of limitable and other kinds', () => {
        PASSIVE_LIMIT_KINDS.add('note');

        expect(
            messages([
                { kind: 'note', text: 'x' },
                { kind: 'modifyStat', stat: 'attackBonus', flat: 1 },
            ])
        ).toEqual(['abilities.validation.passiveLimitsKinds']);
    });
});
