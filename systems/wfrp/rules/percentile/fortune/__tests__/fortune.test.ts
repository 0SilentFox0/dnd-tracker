import { describe, expect, it } from 'vitest';

import { FORTUNE_INPUT } from '../fortune';
import { cannotSpendFortune } from '../no-fortune';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { assertWfrpInput } from '@/systems/wfrp/rules/combat/input';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const actor = (hexed: boolean): BattleParticipant =>
    withWfrpState(
        makeParticipant({
            id: 'a',
            abilities: hexed ? [trait([{ kind: 'wfrpNoFortune' }])] : [],
        }),
        { fortune: 3 }
    );

const input = (kind: 'reroll' | 'notFail') =>
    FORTUNE_INPUT.write({ kind });

const attack = (a: BattleParticipant, kind: 'reroll' | 'notFail') =>
    assertWfrpInput(input(kind), { kind: 'attack', actor: a, targetCount: 1 });

describe('wfrpNoFortune', () => {
    it('blocks spending Fortune', () => {
        expect(cannotSpendFortune(actor(true))).toBe(true);
        expect(() => attack(actor(true), 'reroll')).toThrow();
    });

    it('leaves Fortune alone without the effect', () => {
        expect(cannotSpendFortune(actor(false))).toBe(false);
        expect(() => attack(actor(false), 'reroll')).not.toThrow();
    });
});
