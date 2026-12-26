import { describe, expect, it, vi } from 'vitest';

import { inflictWounds, loseWounds } from '../direct-damage';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const base = { rules: WFRP_RULES, rng: mulberry32(1) };

describe('loseWounds', () => {
    it('removes HP, clamps at 0 and runs the default consequences', () => {
        const a = makeParticipant({ id: 'a', hp: 5, maxHp: 20 });

        const r = loseWounds([a], a, 8, { ...base, round: 1 });

        expect(r.participant.combatStats.currentHp).toBe(0);
        expect(r.participants[0].combatStats.currentHp).toBe(0);
    });

    it('works before the first round (fumble variant)', () => {
        const a = makeParticipant({ id: 'a', hp: 10, maxHp: 20 });

        const r = loseWounds([a], a, 3, { ...base, round: 0 });

        expect(r.participant.combatStats.currentHp).toBe(7);
    });

    it('forwards location (grapple variant) to the consequences', () => {
        const a = makeParticipant({ id: 'a', hp: 10, maxHp: 20 });

        const applyDamage = vi.fn().mockReturnValue({
            participant: a,
            participants: [a],
            messages: [],
        });

        loseWounds([a], a, 2, {
            ...base,
            round: 2,
            location: 'head',
            applyDamage,
        });

        expect(applyDamage).toHaveBeenCalledWith(
            expect.objectContaining({
                amount: 2,
                location: 'head',
                round: 2,
            })
        );
    });

    it('uses the injected applyDamage (miscast variant) with the parked participant', () => {
        const a = makeParticipant({ id: 'a', hp: 10, maxHp: 20 });

        const applyDamage = vi.fn().mockReturnValue({
            participant: a,
            participants: [a],
            messages: [],
        });

        loseWounds([a], a, 4, { ...base, round: 1, applyDamage });

        const input = applyDamage.mock.calls[0][0];

        expect(input.before).toBe(a);
        expect(input.after.combatStats.currentHp).toBe(6);
    });
});

describe('inflictWounds', () => {
    it('ignores non-positive amounts and unknown ids', () => {
        const a = makeParticipant({ id: 'a', hp: 10, maxHp: 20 });

        const applyDamage = vi.fn();

        const ctx = { ...base, round: 1, applyDamage };

        expect(inflictWounds([a], 'a', 0, ctx).participants).toEqual([a]);
        expect(inflictWounds([a], 'zzz', 3, ctx).participants).toEqual([a]);
        expect(applyDamage).not.toHaveBeenCalled();
    });
});
