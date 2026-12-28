import { canPay } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { canAfford, layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { spellActionNotes } from '@/lib/utils/battle/view/dock/action-price';
import { payBlockReason } from '@/lib/utils/battle/view/magic';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

/** Whether the quick card of a spell is live, and what its hint says */
export function quickCast(
    hero: BattleParticipant,
    spell: BookSpell,
    rules: Ruleset
) {
    const { price, reason } = spellActionNotes(hero, spell, rules);

    return {
        // without a mark the slots are checked by the book, as before
        affordable:
            canPay(hero, costOfSpell(spell), rules) &&
            (!layerOf(hero) || canAfford(rules, hero, spell)),
        price,
        reason: reason ?? payBlockReason(rules, hero, spell),
    };
}
