// Flags are written with the first spending; until then an empty budget is refused by the economy alone
import { describe, expect, it, vi } from 'vitest';

import { d20Setup } from '../economy-parity/kit';
import { CORE_MOVES } from '../economy-parity/moves';
import { playBattle } from '../economy-parity/random';
import { packRules } from '../magic-layers-parity/world';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { canPay } from '@/lib/utils/battle/economy/access';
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

const rules = () => ({ ...packRules('srd-5.2'), actionBudgets: noMinor });

describe('a section without a bonus budget', () => {
    it('refuses a bonus action before anything was written', async () => {
        const [start] = await playBattle(
            {
                ...d20Setup('dnd5e', 'srd-5.2', rules),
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

        expect(participants.length).toBeGreaterThan(0);

        for (const p of participants) {
            expect(p.battleData.actionBudget).toBeUndefined();
            expect(canPay(p, { kind: 'minor' }, rules())).toBe(false);
        }
    });
});
