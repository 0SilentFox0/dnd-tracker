import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import { spellSlotCostLabel } from '@/lib/utils/battle/flows';
import type { BookSpell } from '@/types/content/spells';
import type { LogLine } from '@/types/text';

export function slotCostLabelOf(
    s: BookSpell,
    {
        price,
        special,
        grantLabel,
        fallback,
    }: {
        /** what the cast takes of the turn, when not the usual one action */
        price?: LogLine;
        special: boolean;
        grantLabel: LogLine | '' | undefined;
        fallback: Parameters<typeof spellSlotCostLabel>[1];
    }
) {
    const parts = [
        special ? textRef('battleWizards.flow.cost.special') : undefined,
        grantLabel,
    ].filter((p): p is LogLine => p !== undefined && p !== '');

    const paid =
        parts.length > 0
            ? joinLines(parts, ' · ')
            : spellSlotCostLabel(s, fallback);

    // a cantrip has no slot to name
    return price && paid ? joinLines([price, paid], ' · ') : (price ?? paid);
}
