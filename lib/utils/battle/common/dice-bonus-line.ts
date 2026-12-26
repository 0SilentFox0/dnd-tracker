import { textRef } from '@/lib/i18n/translate/text-ref';
import type { BonusDieRoll } from '@/lib/utils/abilities/engine/core/dice-bonus';
import type { LogLine } from '@/types/text';

const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));

export function diceBonusLine(
    who: string,
    rolls: readonly BonusDieRoll[]
): LogLine {
    return textRef('battleLog.diceBonus', {
        who,
        list: rolls.map((r) => `${signed(r.value)} (${r.dice})`).join(', '),
    });
}
