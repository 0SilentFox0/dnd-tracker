import { describe, expect, it } from 'vitest';

import { spellOutcome } from '../magic/spell-outcome';

const spell = (dice: number, spellEffects: unknown[]) => ({
    id: 's',
    name: 'S',
    level: 0,
    dice,
    dieSides: 8 as const,
    spellEffects,
});

const roll = { spellRoll: 100 };

describe('spellOutcome', () => {
    it('names the damage type of the campaign list', () => {
        expect(
            spellOutcome(
                spell(1, [
                    { kind: 'dealDamage', amount: roll, damageType: 'acid' },
                ])
            )
        ).toEqual({ kind: 'damage', dice: '1d8', type: 'acid' });
    });

    it('tells healing from damage', () => {
        expect(
            spellOutcome(spell(2, [{ kind: 'heal', amount: roll }]))
        ).toEqual({ kind: 'heal', dice: '2d8' });
    });

    it('leaves out an unknown type and a spell without dice', () => {
        expect(
            spellOutcome(
                spell(1, [
                    { kind: 'dealDamage', amount: roll, damageType: 'magic' },
                ])
            )
        ).toMatchObject({ type: null });
        expect(spellOutcome(spell(0, []))).toBeNull();
    });
});
