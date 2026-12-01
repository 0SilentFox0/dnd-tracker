import { describe, expect, it } from 'vitest';

import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '../helpers';

import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { attacksPerAction } from '@/lib/utils/battle/attack/attacks-left';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const marked = (
    p: BattleParticipant,
    ...types: string[]
): BattleParticipant => {
    const effects: ActiveEffect[] = types.map((t) =>
        makeEffect(t, { type: 'debuff', effects: [{ type: t, value: 100 }] })
    );

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const me = () => makeParticipant({ id: 'me' });

describe('economy markers', () => {
    it('without markers the helpers only set their own flag', () => {
        const a = applyMainActionUsed(me());

        expect(a.actionFlags.hasUsedAction).toBe(true);
        expect(a.actionFlags.hasUsedBonusAction).toBe(false);

        const b = applyBonusActionUsed(me());

        expect(b.actionFlags.hasUsedBonusAction).toBe(true);
        expect(b.actionFlags.hasUsedAction).toBe(false);
    });

    it('an action pool is consumed before hasUsedAction is set', () => {
        const p = me();

        const pooled = {
            ...p,
            battleData: { ...p.battleData, pendingExtraActions: 1 },
        };

        const next = applyMainActionUsed(pooled);

        expect(next.battleData.pendingExtraActions).toBe(0);
        expect(next.actionFlags.hasUsedAction).toBe(false);
    });

    it('action_or_bonus: an action spends the bonus action and the pool', () => {
        const p = marked(me(), 'action_or_bonus');

        const next = applyMainActionUsed({
            ...p,
            battleData: { ...p.battleData, pendingExtraActions: 0 },
        });

        expect(next.actionFlags.hasUsedAction).toBe(true);
        expect(next.actionFlags.hasUsedBonusAction).toBe(true);
    });

    it('action_or_bonus: a bonus action spends the action', () => {
        const next = applyBonusActionUsed(marked(me(), 'action_or_bonus'));

        expect(next.actionFlags.hasUsedAction).toBe(true);
        expect(next.actionFlags.hasUsedBonusAction).toBe(true);
        expect(next.battleData.pendingExtraActions ?? 0).toBe(0);
    });

    it('one_attack caps attacksPerAction at zero extra attacks', () => {
        const p = marked(me(), 'one_attack');

        expect(attacksPerAction(p, [p])).toBe(0);
    });
});
