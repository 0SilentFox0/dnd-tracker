import {
    allResistances,
    ignoreSources,
    isPartial,
    matchingResistances,
} from './match';
import { damageThreshold, reductionStep } from './reductions';
import type {
    ResistanceOptions,
    ResistanceResult,
    RuledResistanceOptions,
} from './types';

import { BATTLE_CONSTANTS } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { DamageStep } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

export function immunityNote(targetName: string, steps: DamageStep[]): LogLine {
    const step = steps.find((s) => s.kind === 'immunity');

    return step
        ? textRef('battleLog.resistance.immunityNote', {
              target: targetName,
              label: step.label,
          })
        : '';
}

const clampPercent = (n: number) =>
    Math.max(
        -BATTLE_CONSTANTS.RESISTANCE_PERCENT_CAP,
        Math.min(BATTLE_CONSTANTS.RESISTANCE_PERCENT_CAP, n)
    );

function netPercent(
    matches: { percent: number }[],
    opts: RuledResistanceOptions
): number {
    const percents = matches.map((m) => m.percent);

    const { combineResistance } = ruleSystemOf(opts.rules).combat;

    return clampPercent(
        combineResistance
            ? combineResistance(percents, opts.rules)
            : percents.reduce((sum, percent) => sum + percent, 0)
    );
}

function ignoredNote(
    target: BattleParticipant,
    damage: number,
    damageType: string,
    opts: ResistanceOptions | undefined,
    result: ResistanceResult
): ResistanceResult {
    if (!opts?.attacker) return result;

    const sources = ignoreSources(opts.attacker, damageType, opts);

    if (
        !sources.length ||
        !allResistances(target, damageType, opts).some((m) =>
            isPartial(m.percent)
        )
    )
        return result;

    const label = sources.map((e) => e.label).join(', ');

    return {
        ...result,
        breakdown: [
            ...result.breakdown,
            textRef('battleLog.resistance.ignored', {
                label,
                type: damageType,
            }),
        ],
        steps: [
            { label, side: 'attacker', kind: 'flat', value: 0, after: damage },
            ...result.steps,
        ],
    };
}

export function hasImmunity(
    target: BattleParticipant,
    damageType: string,
    opts?: ResistanceOptions
): boolean {
    return matchingResistances(target, damageType, opts).some(
        (f) => f.percent >= 100
    );
}

export function getCombinedResistancePercent(
    target: BattleParticipant,
    damageType: string,
    opts: RuledResistanceOptions
): number {
    return netPercent(matchingResistances(target, damageType, opts), opts);
}

export function applyResistance(
    target: BattleParticipant,
    damage: number,
    damageType: string,
    opts: RuledResistanceOptions
): ResistanceResult {
    const result = reductionStep(
        target,
        damageType,
        ignoredNote(
            target,
            damage,
            damageType,
            opts,
            applyPercentResistance(target, damage, damageType, opts)
        ),
        opts
    );

    const threshold = damageThreshold(target, opts);

    if (
        threshold === 0 ||
        result.finalDamage <= 0 ||
        result.finalDamage >= threshold
    )
        return result;

    return {
        ...result,
        finalDamage: 0,
        breakdown: [
            ...result.breakdown,
            textRef('battleLog.resistance.threshold', {
                damage: result.finalDamage,
                threshold,
            }),
        ],
        steps: [
            ...result.steps,
            {
                label: textRef('battleLog.resistance.thresholdStep', {
                    threshold,
                }),
                side: 'target',
                kind: 'immunity',
                value: -100,
                after: 0,
            },
        ],
    };
}

function applyPercentResistance(
    target: BattleParticipant,
    damage: number,
    damageType: string,
    opts: RuledResistanceOptions
): ResistanceResult {
    const breakdown: LogLine[] = [];

    let finalDamage = damage;

    const matches = matchingResistances(target, damageType, opts);

    const immune = matches.find((m) => m.percent >= 100);

    if (immune) {
        breakdown.push(
            textRef('battleLog.resistance.immune', { damage, type: damageType })
        );

        return {
            finalDamage: 0,
            immunityApplied: true,
            resistanceApplied: false,
            breakdown,
            steps: [
                {
                    label: immune.label,
                    side: 'target',
                    kind: 'immunity',
                    value: -100,
                    after: 0,
                    icon: immune.icon,
                },
            ],
        };
    }

    const resistancePercent = netPercent(matches, opts);

    if (resistancePercent !== 0) {
        finalDamage = Math.floor(
            damage * (1 - resistancePercent / BATTLE_CONSTANTS.PERCENT_DIVISOR)
        );
        breakdown.push(
            resistancePercent > 0
                ? textRef('battleLog.resistance.resist', {
                      damage,
                      type: damageType,
                      percent: resistancePercent,
                      final: finalDamage,
                  })
                : textRef('battleLog.resistance.vulnerable', {
                      damage,
                      type: damageType,
                      percent: -resistancePercent,
                      final: finalDamage,
                  })
        );

        let used = 0;

        const steps = matches.map((m, i): DamageStep => {
            used = Math.min(resistancePercent, used + m.percent);

            const after =
                i === matches.length - 1
                    ? finalDamage
                    : Math.floor(
                          damage * (1 - used / BATTLE_CONSTANTS.PERCENT_DIVISOR)
                      );

            return {
                label: m.label,
                side: 'target',
                kind: 'percent',
                value: -m.percent,
                after,
                icon: m.icon,
            };
        });

        return {
            finalDamage,
            immunityApplied: false,
            resistanceApplied: true,
            breakdown,
            steps,
        };
    }

    breakdown.push(
        textRef('battleLog.resistance.plain', { damage, type: damageType })
    );

    return {
        finalDamage,
        immunityApplied: false,
        resistanceApplied: false,
        breakdown,
        steps: [],
    };
}
