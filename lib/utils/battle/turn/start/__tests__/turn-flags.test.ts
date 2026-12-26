import { describe, expect, it } from 'vitest';

import { EffectMarker } from '@/lib/constants/battle';
import { seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { resetTurnFlags } from '@/lib/utils/battle/turn/start/turn-flags';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const effect = (
    id: string,
    effects: ActiveEffect['effects']
): ActiveEffect =>
    ({
        id,
        name: id,
        type: 'debuff',
        remainingRounds: 1,
        effects,
    }) as unknown as ActiveEffect;

const withEffects = (list: ActiveEffect[]): BattleParticipant => {
    const p = createMockParticipant();

    return { ...p, battleData: { ...p.battleData, activeEffects: list } };
};

const run = (original: BattleParticipant, updated: BattleParticipant, roll = 0.5) =>
    resetTurnFlags(updated, original, [updated], seq(roll), DEFAULT_RULES);

describe('resetTurnFlags', () => {
    it('reads markers from effects present at turn start', () => {
        const original = withEffects([
            effect('a', [{ type: EffectMarker.NO_BONUS_ACTION, value: 1 }]),
        ]);

        const flags = run(original, original).participant.actionFlags;

        expect(flags.hasUsedBonusAction).toBe(true);
        expect(flags.hasUsedReaction).toBe(false);
        expect(flags.hasUsedAction).toBe(false);
    });

    it('reads markers from effects applied during start-of-turn processing', () => {
        const original = withEffects([]);

        const updated = withEffects([
            effect('zone', [
                { type: EffectMarker.NO_BONUS_ACTION, value: 1 },
                { type: EffectMarker.NO_REACTION, value: 1 },
                { type: EffectMarker.SKIP_ACTION, value: 100 },
            ]),
        ]);

        const out = run(original, updated);

        expect(out.participant.actionFlags).toMatchObject({
            hasUsedAction: true,
            hasUsedBonusAction: true,
            hasUsedReaction: true,
        });
        expect(out.skippedBy?.percent).toBe(100);
    });

    it('leaves flags clear when nothing carries markers', () => {
        const original = withEffects([]);

        const updated = withEffects([effect('plain', [])]);

        expect(run(original, updated).participant.actionFlags).toMatchObject({
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
        });
    });

    it('a later turn without the effect clears the flags', () => {
        const original = withEffects([]);

        expect(run(original, original).participant.actionFlags.hasUsedAction).toBe(
            false
        );
    });
});
