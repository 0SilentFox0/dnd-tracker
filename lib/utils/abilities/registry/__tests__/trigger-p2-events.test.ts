import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';
import { type Trigger,TriggerSchema } from '@/lib/utils/abilities/schema';
import type { AbilityEvent } from '@/types/abilities';

describe('p2 event triggers', () => {
    const a = makeParticipant({ id: 'a' });

    const b = makeParticipant({ id: 'b' });

    const ps = [a, b];

    const m = (t: Trigger, e: AbilityEvent, o = a) =>
        triggerMatches(t, e, o, ps);

    const hit = (spellId?: string): AbilityEvent => ({
        type: 'hit',
        actorId: 'a',
        targetId: 'b',
        attackKind: 'melee',
        damage: 3,
        spellId,
    });

    it('hit defaults to weapon source', () => {
        const t: Trigger = { event: 'hit', role: 'attacker' };

        expect(m(t, hit())).toBe(true);
        expect(m(t, hit('s1'))).toBe(false);
        expect(m({ ...t, source: 'spell' }, hit('s1'))).toBe(true);
        expect(m({ ...t, source: 'spell' }, hit())).toBe(false);
        expect(m({ ...t, source: 'any' }, hit('s1'))).toBe(true);
    });

    it('miss matches attacker/target and any source by default', () => {
        const e: AbilityEvent = {
            type: 'miss',
            actorId: 'a',
            targetId: 'b',
            attackKind: 'ranged',
            spellId: 's1',
        };

        const t: Trigger = { event: 'miss', role: 'attacker' };

        expect(m(t, e)).toBe(true);
        expect(m(t, { ...e, spellId: undefined })).toBe(true);
        expect(m(t, e, b)).toBe(false);
        expect(m({ event: 'miss', role: 'target' }, e, b)).toBe(true);
        expect(m({ ...t, source: 'weapon' }, e)).toBe(false);
        expect(m({ ...t, attackKind: 'melee' }, e)).toBe(false);
    });

    it('damageTaken filters by role, amount and kinds', () => {
        const e: AbilityEvent = {
            type: 'damageTaken',
            actorId: 'a',
            targetId: 'b',
            amount: 5,
            damageType: 'fire',
        };

        const t: Trigger = { event: 'damageTaken', role: 'target' };

        expect(m(t, e, b)).toBe(true);
        expect(m(t, e, a)).toBe(false);
        expect(m({ event: 'damageTaken', role: 'source' }, e, a)).toBe(true);
        expect(m({ ...t, minAmount: 5 }, e, b)).toBe(true);
        expect(m({ ...t, minAmount: 5 }, { ...e, amount: 4 }, b)).toBe(false);
        expect(m({ ...t, damageKinds: ['fire'] }, e, b)).toBe(true);
        expect(m({ ...t, damageKinds: ['cold'] }, e, b)).toBe(false);
        expect(
            m(
                { ...t, damageKinds: ['fire'] },
                { ...e, damageType: undefined },
                b
            )
        ).toBe(false);
    });

    it('healed matches target and healer', () => {
        const e: AbilityEvent = {
            type: 'healed',
            actorId: 'a',
            targetId: 'b',
            amount: 4,
        };

        expect(m({ event: 'healed', role: 'target' }, e, b)).toBe(true);
        expect(m({ event: 'healed', role: 'target' }, e, a)).toBe(false);
        expect(m({ event: 'healed', role: 'healer' }, e, a)).toBe(true);
        expect(m({ event: 'healed', role: 'healer' }, e, b)).toBe(false);
    });

    it('healed with fromSpell ignores healing that is not from a spell', () => {
        const base: AbilityEvent = {
            type: 'healed',
            actorId: 'a',
            targetId: 'b',
            amount: 4,
        };

        const t: Trigger = { event: 'healed', role: 'target', fromSpell: true };

        expect(m(t, base, b)).toBe(false);
        expect(m(t, { ...base, fromSpell: true }, b)).toBe(true);
    });

    it('saveResolved filters by result, role and ability', () => {
        const e: AbilityEvent = {
            type: 'saveResolved',
            actorId: 'a',
            targetId: 'b',
            ability: 'dexterity',
            success: false,
        };

        const t: Trigger = {
            event: 'saveResolved',
            result: 'fail',
            role: 'saver',
        };

        expect(m(t, e, b)).toBe(true);
        expect(m(t, e, a)).toBe(false);
        expect(m({ ...t, role: 'caster' }, e, a)).toBe(true);
        expect(m(t, { ...e, success: true }, b)).toBe(false);
        expect(m({ ...t, result: 'any' }, { ...e, success: true }, b)).toBe(
            true
        );
        expect(m({ ...t, ability: 'wisdom' }, e, b)).toBe(false);
        expect(m({ ...t, ability: 'dexterity' }, e, b)).toBe(true);
    });

    it('moved filters by cause and matches the moved participant', () => {
        const e: AbilityEvent = {
            type: 'moved',
            actorId: 'a',
            targetId: 'b',
            forced: true,
        };

        expect(m({ event: 'moved', cause: 'forced' }, e, b)).toBe(true);
        expect(m({ event: 'moved', cause: 'forced' }, e, a)).toBe(false);
        expect(
            m({ event: 'moved', cause: 'forced' }, { ...e, forced: false }, b)
        ).toBe(false);
        expect(
            m(
                { event: 'moved', cause: 'voluntary' },
                { ...e, forced: false },
                b
            )
        ).toBe(true);
        expect(m({ event: 'moved', cause: 'any' }, e, b)).toBe(true);
    });

    it('rejects empty damageKinds', () => {
        expect(
            TriggerSchema.safeParse({
                event: 'damageTaken',
                role: 'target',
                damageKinds: [],
            }).success
        ).toBe(false);
        expect(
            TriggerSchema.safeParse({
                event: 'damageTaken',
                role: 'target',
                minAmount: 0,
            }).success
        ).toBe(false);
    });
});
