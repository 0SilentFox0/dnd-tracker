import { describe, expect, it, vi } from 'vitest';

import { makeEffect, makeParticipant, resolved, seq } from './fixtures';

import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { noSaves } from '@/lib/utils/battle/saves/none';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';

vi.mock('@/lib/utils/battle/saves/access', () => ({
    savesOf: () => noSaves,
    proficiencyOf: () => ({ fromClasses: () => undefined, withGranted: (p: unknown) => p, bonus: () => 0 }),
}));

describe('repeatSave in a system without rollEffectEnds', () => {
    it('is a no-op without errors', () => {
        const a = resolved({
            trigger: { event: 'bonusAction' },
            effects: [
                { kind: 'repeatSave', target: 'self', match: { condition: 'paralyzed' } },
            ],
        });

        const p = makeParticipant({ id: 'h', abilities: [a] });

        const held = makeEffect('hold', {
            effects: [{ type: 'paralyzed', value: 1 }],
            saveEnds: { ability: 'wisdom', dc: 1 },
        });

        const r = runAbilities(
            [{ ...p, battleData: { ...p.battleData, activeEffects: [held] } }],
            { type: 'bonusAction', actorId: 'h', abilityKey: a.key } as AbilityEvent,
            { round: 1, rng: seq(0.5), rules: DEFAULT_RULES }
        );

        expect(r.participants[0].battleData.activeEffects).toHaveLength(1);
    });
});
