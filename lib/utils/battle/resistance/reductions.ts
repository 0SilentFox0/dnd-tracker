import { matchesDamageType } from './match';
import type { ResistanceOptions, ResistanceResult } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { diceAverage, rollDice } from '@/lib/utils/common/dice';
import type { BattleParticipant } from '@/types/battle';

function matchingReductions(
    target: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions = {}
) {
    const { entries } = collectModifiers(
        withSelf(opts.participants ?? [], target),
        target.basicInfo.id,
        { flag: 'damageReduction' },
        opts.extra
    );

    return entries.flatMap((e) =>
        e.flag?.flag === 'damageReduction' &&
        (!e.flag.damageTypes ||
            e.flag.damageTypes.some((t) =>
                matchesDamageType(
                    t,
                    damageType,
                    opts.fromSpell === true,
                    opts.rules?.system
                )
            ))
            ? [{ label: e.label, amount: e.flag.amount, perTurn: !!e.flag.perTurn }]
            : []
    );
}

export function markPerTurnSpent(p: BattleParticipant): BattleParticipant {
    return p.battleData.damageReductionUsed
        ? p
        : { ...p, battleData: { ...p.battleData, damageReductionUsed: true } };
}

export function reductionStep(
    target: BattleParticipant,
    damageType: string,
    result: ResistanceResult,
    opts: ResistanceOptions = {}
): ResistanceResult {
    if (result.immunityApplied || result.finalDamage <= 0) return result;

    const spent = !!target.battleData.damageReductionUsed || !!opts.perTurnSpent;

    const active = matchingReductions(target, damageType, opts).filter(
        (r) => !r.perTurn || !spent
    );

    if (!active.length) return result;

    const consumed = active.some((r) => r.perTurn);

    const value = active.reduce(
        (sum, r) =>
            sum +
            (typeof r.amount === 'number'
                ? r.amount
                : opts.rng
                  ? rollDice(r.amount, opts.rng)
                  : Math.floor(diceAverage(r.amount))),
        0
    );

    const finalDamage = Math.max(0, result.finalDamage - value);

    return {
        ...result,
        finalDamage,
        ...(consumed && { perTurnSpent: true }),
        breakdown: [
            ...result.breakdown,
            textRef('battleLog.resistance.reduction', {
                label: active.map((r) => r.label).join(', '),
                value,
            }),
        ],
        steps: [
            ...result.steps,
            {
                label: active.map((r) => r.label).join(', '),
                side: 'target',
                kind: 'flat',
                value: -value,
                after: finalDamage,
            },
        ],
    };
}

export function damageThreshold(
    target: BattleParticipant,
    opts: ResistanceOptions = {}
): number {
    const { entries } = collectModifiers(
        withSelf(opts.participants ?? [], target),
        target.basicInfo.id,
        { flag: 'damageThreshold' },
        opts.extra
    );

    return Math.max(
        0,
        ...entries.map((e) =>
            e.flag?.flag === 'damageThreshold' ? e.flag.value : 0
        )
    );
}
