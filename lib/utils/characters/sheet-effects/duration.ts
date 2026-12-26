import { DURATION_UNIT_MINUTES } from '@/lib/constants/campaign/game-clock';
import {
    MAX_DURATION_ROUNDS,
    ROUNDS_PER_MINUTE,
} from '@/lib/constants/duration';
import { castFormulaContext } from '@/lib/utils/abilities/engine/core/formula/cast-values';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { clamp } from '@/lib/utils/common/clamp';
import { expandDice } from '@/lib/utils/common/dice';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';
import type { BattleParticipant } from '@/types/battle';

export function sheetDuration(
    sheet: Pick<SheetEffectSpellEffect, 'duration'>,
    caster: BattleParticipant,
    sl: number
): { rounds: number; minutes: number } {
    const { amount, unit } = sheet.duration;

    const raw =
        typeof amount === 'number'
            ? amount
            : Math.floor(
                  evaluateFormula(
                      expandDice(amount.formula, 'average'),
                      castFormulaContext(caster, Math.max(0, sl))
                  )
              );

    const n = clamp(Number.isFinite(raw) ? raw : 0, 1, 99);

    if (unit === 'round')
        return {
            rounds: Math.min(n, MAX_DURATION_ROUNDS),
            minutes: Math.ceil(n / ROUNDS_PER_MINUTE),
        };

    const minutes = n * DURATION_UNIT_MINUTES[unit];

    return {
        rounds: Math.min(minutes * ROUNDS_PER_MINUTE, MAX_DURATION_ROUNDS),
        minutes,
    };
}
