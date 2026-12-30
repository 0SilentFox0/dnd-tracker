import { canPay } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { castableByGrant } from '@/lib/utils/battle/flows/spell/grants';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { spellActionNotes } from '@/lib/utils/battle/view/dock/action-price';
import { canPayFor } from '@/lib/utils/battle/view/dock/hero';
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

    const granted = !!spell.grantKey || castableByGrant(hero, spell.id);

    return {
        // without a mark or an own pay the slots are checked by the book, as before
        affordable:
            canPay(hero, costOfSpell(spell), rules) &&
            ((!layerOf(hero) && !ownPayOf(rules, spell)) ||
                canPayFor(hero, spell, rules)),
        price,
        reason:
            reason ??
            (granted ? undefined : payBlockReason(rules, hero, spell)),
    };
}
