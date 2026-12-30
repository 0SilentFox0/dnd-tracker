import type {
    AbilityTarget,
    Amount,
    AnyConditionKey,
    CustomConditionKey,
    DamageFilterKind,
    Flat,
    Limits,
    StatKey,
} from '@/lib/utils/abilities/schema';
import {
    ABILITY_TARGETS,
    CONDITION_KEYS,
    isCustomConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
import {
    CONDITION_NAME_KEY,
    durationSeg,
    formulaParam,
    seg,
    type Segment,
} from '@/lib/utils/abilities/segments';
import { signed } from '@/lib/utils/common/format/format';
import { allConditionKeys } from '@/lib/utils/rules/systems/lookup';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

export const conditionKeysAll = (): readonly AnyConditionKey[] => [
    ...CONDITION_KEYS,
    ...allConditionKeys(),
];

export const TARGET_KEYS: readonly AbilityTarget[] = ABILITY_TARGETS;

export const damageTypeSegment = (type: string): Segment =>
    moduleVocab('damageTypes').some(
        // a type named elsewhere has no word in the registry texts
        (t) => t.id === type && t.label === `gameTerms.damageTypes.${type}`
    )
        ? seg(`damageTypes.${type}`)
        : seg('summary.text', { value: type });

export const statSegment = (k: StatKey): Segment => seg(`stats.${k}`);

/** `id` is a scale's id, or its name where the caller knows the campaign's scales */
export const scaleSegment = (id: string | undefined): Segment =>
    seg('summary.scaleName', { id });

export const targetSegment = (k: AbilityTarget): Segment => seg(`targets.${k}`);

export const damageFilterSegment = (k: DamageFilterKind): Segment =>
    seg(`damageFilters.${k}`);

export const conditionKeySegment = (
    k: AnyConditionKey | CustomConditionKey
): Segment =>
    isCustomConditionKey(k)
        ? seg(CONDITION_NAME_KEY, { id: k.slice('custom:'.length) })
        : seg(`options.condition.${k}`);

/** A key typed by hand is shown as it is while no condition has it */
export const typedConditionLabel = (k: string): Segment | string =>
    isCustomConditionKey(k) || conditionKeysAll().includes(k)
        ? conditionKeySegment(k as AnyConditionKey)
        : k;

export function flatSegment(flat: Flat | { spellRoll: number }): Segment {
    if (typeof flat === 'number')
        return seg('summary.flat.number', { value: signed(flat) });

    if ('spellRoll' in flat)
        return flat.spellRoll === 100
            ? seg('summary.flat.spellRollFull')
            : flat.spellRoll === -100
              ? seg('summary.flat.spellRollNegFull')
              : seg('summary.flat.spellRollPct', {
                    value: signed(flat.spellRoll),
                });

    return 'formula' in flat
        ? seg('summary.flat.formula', { formula: formulaParam(flat.formula) })
        : seg('summary.flat.scale', { scale: flat.scale });
}

export function amountSegment(amount: Amount): Segment {
    if (typeof amount === 'number' || typeof amount === 'string')
        return seg('summary.amount.value', { value: amount });

    if ('scale' in amount)
        return seg('summary.amount.scale', { scale: amount.scale });

    if ('formula' in amount)
        return seg('summary.amount.formula', {
            formula: formulaParam(amount.formula),
        });

    if ('spellRoll' in amount) {
        if (typeof amount.spellRoll !== 'number')
            return seg('summary.amount.spellRollFormula', {
                formula: formulaParam(amount.spellRoll.formula),
            });

        return amount.spellRoll === 100
            ? seg('summary.amount.spellRollFull')
            : seg('summary.amount.spellRollPct', { value: amount.spellRoll });
    }

    if (amount.percentOf === 'ownerAttack')
        return seg('summary.amount.percentOwnerAttack', {
            value: amount.value,
        });

    return seg(
        amount.percentOf === 'eventDamage'
            ? 'summary.amount.percentOfEventDamage'
            : 'summary.amount.percentOfMaxHp',
        { value: amount.value }
    );
}

function perRestSegment(r: NonNullable<Limits['perRest']>): Segment {
    const rest = seg(
        r.rest === 'short'
            ? 'summary.limits.restShort'
            : 'summary.limits.restLong'
    );

    if (typeof r.uses === 'number')
        return seg('summary.limits.perRestN', { n: r.uses, rest });

    return seg('summary.limits.perRestExpr', {
        expr:
            'formula' in r.uses
                ? seg('summary.amount.formula', {
                      formula: formulaParam(r.uses.formula),
                  })
                : `[${r.uses.scale}]`,
        rest,
    });
}

export function limitsSegments(l: Limits | undefined): Segment[] {
    if (!l) return [];

    return [
        l.perBattle
            ? seg('summary.limits.perBattle', { n: l.perBattle })
            : null,
        l.perRest ? perRestSegment(l.perRest) : null,
        l.perRound ? seg('summary.limits.perRound', { n: l.perRound }) : null,
        l.perTurn ? seg('summary.limits.perTurn', { n: l.perTurn }) : null,
        l.cooldownRounds
            ? seg('summary.limits.cooldown', {
                  duration: durationSeg(l.cooldownRounds),
              })
            : null,
        l.chance ? seg('summary.limits.chance', { n: l.chance }) : null,
        l.lair ? seg('summary.limits.lair') : null,
        l.legendaryCost
            ? seg('summary.limits.legendary', { n: l.legendaryCost })
            : null,
        l.pool
            ? seg('summary.limits.pool', { key: l.pool.key, cost: l.pool.cost })
            : null,
    ].filter((x): x is Segment => !!x);
}

export function percentSegment(p: Flat): Segment {
    if (typeof p === 'number')
        return seg('summary.percent.number', { value: signed(p) });

    return 'formula' in p
        ? seg('summary.percent.formula', { formula: formulaParam(p.formula) })
        : seg('summary.percent.scale', { scale: p.scale });
}
