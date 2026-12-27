import { describe, expect, it } from 'vitest';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { spendOwnAction } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { spellActionNotes } from '@/lib/utils/battle/view/dock/action-price';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';

const SPELL = { cost: 'action' } as Parameters<typeof costOfSpell>[0];

const rules: Ruleset = {
    ...DEFAULT_RULES,
    actionBudgets: {
        ...ACTION_BUDGETS_DEFAULTS,
        mode: 'own',
        costs: { spell: { budget: 'minor', amount: 1 } },
        limits: [{ use: 'spell', perTurn: 1 }],
    },
};

describe('what a spell card says of the campaign price', () => {
    it('names the bonus budget even for a price of one', () => {
        expect(spellActionNotes(createMockParticipant(), SPELL, rules)).toEqual(
            {
                price: textRef('battle.dock.priceOf', {
                    name: textRef('battle.dock.bonus'),
                    n: 1,
                }),
                reason: undefined,
            }
        );
    });

    it('names the limit once it is reached', () => {
        const cast = spendOwnAction(
            createMockParticipant(),
            costOfSpell(SPELL),
            rules
        );

        expect(spellActionNotes(cast, SPELL, rules).reason).toMatchObject({
            message: 'battle.refusal.actionLimit',
        });
    });

    it('says nothing in the system turn', () => {
        const cast = spendOwnAction(
            createMockParticipant(),
            costOfSpell(SPELL),
            DEFAULT_RULES
        );

        expect(spellActionNotes(cast, SPELL, DEFAULT_RULES)).toEqual({
            price: undefined,
            reason: undefined,
        });
    });
});
