import { BATTLE_CONSTANTS } from '@/lib/constants/battle';
import { PHYSICAL_DAMAGE_TYPES } from '@/lib/constants/damage';
import { textRef } from '@/lib/i18n/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import type { AttackKind, StaticEffect } from '@/lib/utils/abilities/schema';
import { diceAverage, rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { DamageStep } from '@/types/battle-actions';
import type { LogLine } from '@/types/text';

export interface ResistanceOptions {
    participants?: BattleParticipant[];
    fromSpell?: boolean;
    attackKind?: AttackKind;
    extra?: StaticEffect[];
    school?: string | null;
    rules?: Ruleset;
    rng?: Rng;
    perTurnSpent?: boolean;
    attacker?: BattleParticipant;
}

export interface ResistanceResult {
    finalDamage: number;
    perTurnSpent?: boolean;
    immunityApplied: boolean;
    resistanceApplied: boolean;
    breakdown: LogLine[];
    steps: DamageStep[];
}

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
    opts: ResistanceOptions = {}
): number {
    const percents = matches.map((m) => m.percent);

    const combine =
        opts.rules && ruleSystemOf(opts.rules).combat.combineResistance;

    return clampPercent(
        opts.rules && combine
            ? combine(percents, opts.rules)
            : percents.reduce((sum, percent) => sum + percent, 0)
    );
}

function matchesDamageType(
    flagType: string,
    damageType: string,
    fromSpell: boolean
): boolean {
    const t = damageType.toLowerCase();

    const f = flagType.toLowerCase();

    return (
        f === 'all' ||
        f === t ||
        (f === 'physical' && PHYSICAL_DAMAGE_TYPES.includes(t)) ||
        (f === 'spell' && (fromSpell || t === 'spell' || t === 'magic'))
    );
}

export function ignoresResistance(
    attacker: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions = {}
): boolean {
    return ignoreSources(attacker, damageType, opts).length > 0;
}

function ignoreSources(
    attacker: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions
) {
    const { entries } = collectModifiers(
        withSelf(opts.participants ?? [], attacker),
        attacker.basicInfo.id,
        { flag: 'ignoreResistance' },
        opts.extra
    );

    return entries.filter(
        (e) =>
            e.flag?.flag === 'ignoreResistance' &&
            (!e.flag.damageTypes ||
                e.flag.damageTypes.some((t) =>
                    matchesDamageType(t, damageType, opts.fromSpell === true)
                ))
    );
}

const isPartial = (percent: number) => percent > 0 && percent < 100;

function allResistances(
    target: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions
) {
    const { entries } = collectModifiers(
        withSelf(opts.participants ?? [], target),
        target.basicInfo.id,
        { flag: 'resistance' },
        opts.extra
    );

    return entries.flatMap((e) =>
        e.flag?.flag === 'resistance' &&
        (!e.flag.attackKind || e.flag.attackKind === opts.attackKind) &&
        (!e.flag.school ||
            (opts.fromSpell === true && e.flag.school === opts.school)) &&
        matchesDamageType(
            e.flag.damageType,
            damageType,
            opts.fromSpell === true
        )
            ? [{ label: e.label, percent: e.flag.percent, icon: e.icon }]
            : []
    );
}

function matchingResistances(
    target: BattleParticipant,
    damageType: string,
    opts: ResistanceOptions = {}
) {
    const all = allResistances(target, damageType, opts);

    return opts.attacker && ignoresResistance(opts.attacker, damageType, opts)
        ? all.filter((m) => !isPartial(m.percent))
        : all;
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
        !allResistances(target, damageType, opts).some((m) => isPartial(m.percent))
    )
        return result;

    const label = sources.map((e) => e.label).join(', ');

    return {
        ...result,
        breakdown: [
            ...result.breakdown,
            textRef('battleLog.resistance.ignored', { label, type: damageType }),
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
    opts?: ResistanceOptions
): number {
    return netPercent(matchingResistances(target, damageType, opts), opts);
}

export function applyResistance(
    target: BattleParticipant,
    damage: number,
    damageType: string,
    opts?: ResistanceOptions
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
                matchesDamageType(t, damageType, opts.fromSpell === true)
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

function reductionStep(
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

function damageThreshold(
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

function applyPercentResistance(
    target: BattleParticipant,
    damage: number,
    damageType: string,
    opts?: ResistanceOptions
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
