import type { DiceBonus } from './collect-modifiers';

import { textRef } from '@/lib/i18n/text-ref';
import { diceAverage, rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { LogLine } from '@/types/text';

export interface BonusDieRoll {
    label: LogLine;
    dice: string;
    value: number;
}

const unsigned = (dice: string) => dice.replace(/^[+-]/, '');

const signOf = (dice: string) => (dice.startsWith('-') ? -1 : 1);

/** Rolls each bonus `times` over; without an rng the floored sum of averages is used and no per-die rolls are reported. */
export function rollDiceBonuses(
    bonuses: readonly DiceBonus[],
    rng?: Rng
): { total: number; rolls: BonusDieRoll[] } {
    if (!rng)
        return {
            total: Math.floor(
                bonuses.reduce(
                    (sum, b) =>
                        sum +
                        signOf(b.dice) * diceAverage(unsigned(b.dice)) * b.times,
                    0
                )
            ),
            rolls: [],
        };

    const rolls = bonuses.flatMap((b) =>
        Array.from({ length: b.times }, () => ({
            label: b.label,
            dice: b.dice,
            value: signOf(b.dice) * rollDice(unsigned(b.dice), rng),
        }))
    );

    return { total: rolls.reduce((sum, r) => sum + r.value, 0), rolls };
}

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
