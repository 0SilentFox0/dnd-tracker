import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';
import {
    AbilitySchema,
    isActionScopedTrigger,
    TriggerSchema,
} from '@/lib/utils/abilities/schema';
import type { AbilityEvent } from '@/types/abilities';

describe('reaction trigger', () => {
    const reactor = makeParticipant({ id: 'r' });

    const other = makeParticipant({ id: 'o' });

    const ps = [reactor, other];

    const hitAgainst = (over: Partial<AbilityEvent> = {}) =>
        ({
            type: 'reaction',
            on: 'hitAgainst',
            reactorId: 'r',
            actorId: 'x',
            targetId: 'r',
            attackKind: 'melee',
            ...over,
        }) as AbilityEvent;

    it('schema accepts hitAgainst with ally and range, rejects unknown on', () => {
        expect(
            TriggerSchema.safeParse({
                event: 'reaction',
                on: 'hitAgainst',
                whose: 'ally',
                rangeFt: 5,
            }).success
        ).toBe(true);
        expect(
            TriggerSchema.safeParse({ event: 'reaction', on: 'saveFailed' })
                .success
        ).toBe(false);
    });

    it('matches the reactor when it is the target (self)', () => {
        const t = { event: 'reaction', on: 'hitAgainst' } as const;

        expect(triggerMatches(t, hitAgainst(), reactor, ps)).toBe(true);
        expect(triggerMatches(t, hitAgainst(), other, ps)).toBe(false);
    });

    it('whose ally does not match when the target is the reactor', () => {
        const t = {
            event: 'reaction',
            on: 'hitAgainst',
            whose: 'ally',
        } as const;

        expect(triggerMatches(t, hitAgainst(), reactor, ps)).toBe(false);
        expect(
            triggerMatches(t, hitAgainst({ targetId: 'o' }), reactor, ps)
        ).toBe(true);
    });

    it('attackKind filters', () => {
        const t = {
            event: 'reaction',
            on: 'hitAgainst',
            attackKind: 'melee',
        } as const;

        expect(
            triggerMatches(t, hitAgainst({ attackKind: 'ranged' }), reactor, ps)
        ).toBe(false);
    });

    it('is not fired by ordinary events', () => {
        const t = { event: 'reaction', on: 'damageTaken' } as const;

        expect(
            triggerMatches(
                t,
                {
                    type: 'hit',
                    actorId: 'x',
                    targetId: 'r',
                    attackKind: 'melee',
                    damage: 3,
                },
                reactor,
                ps
            )
        ).toBe(false);
        expect(
            triggerMatches(
                t,
                { type: 'damageTaken', actorId: 'x', targetId: 'r', amount: 3 },
                reactor,
                ps
            )
        ).toBe(false);
    });

    it('is action scoped only for hitAgainst', () => {
        expect(
            isActionScopedTrigger({ event: 'reaction', on: 'hitAgainst' })
        ).toBe(true);
        expect(
            isActionScopedTrigger({ event: 'reaction', on: 'damageTaken' })
        ).toBe(false);
    });

    it('ability accepts a timeless armor bonus on hitAgainst', () => {
        const r = AbilitySchema.safeParse({
            id: 'parry',
            name: 'Parry',
            trigger: { event: 'reaction', on: 'hitAgainst' },
            effects: [{ kind: 'modifyStat', stat: 'armor', flat: 2 }],
        });

        expect(r.success).toBe(true);
    });
});
