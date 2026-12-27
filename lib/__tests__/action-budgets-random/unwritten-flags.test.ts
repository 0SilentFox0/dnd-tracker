// A budget with nothing in it reads as used from the first step, also before anything was spent
import { describe, expect, it, vi } from 'vitest';

import { d20Setup } from '../economy-parity/kit';
import { CORE_MOVES } from '../economy-parity/moves';
import { playBattle } from '../economy-parity/random';
import { packRules } from '../magic-layers-parity/world';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

const noMinor = {
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own' as const,
    budgets: ACTION_BUDGETS_DEFAULTS.budgets.slice(0, 1),
};

describe('a section without a bonus budget', () => {
    it('shows the bonus action as used for everyone at the start', async () => {
        const [start] = await playBattle(
            {
                ...d20Setup('dnd5e', 'srd-5.2', () => ({
                    ...packRules('srd-5.2'),
                    actionBudgets: noMinor,
                })),
                seeds: 1,
                moves: CORE_MOVES,
            },
            1,
            {},
            true
        );

        const { participants } = JSON.parse(start.state ?? '') as {
            participants: BattleParticipant[];
        };

        expect(
            participants
                .filter((p) => !p.actionFlags.hasUsedBonusAction)
                .map((p) => p.basicInfo.id)
        ).toEqual([]);
    });
});
