import { DURATION_FIELD, type FieldMeta, TARGET_FIELD } from '../fields';
import {
    damageFilterSegment,
    flatSegment,
    percentSegment,
    scaleSegment,
    statSegment,
} from '../labels';
import { immuneTo } from './each';
import { linkAnchor } from './linked-condition';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { lineKey, textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { durationRounds } from '@/lib/utils/abilities/engine/core/formula/duration';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
import {
    findParticipant,
    participantNames,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { abilityNature } from '@/lib/utils/abilities/engine/effects/effect-nature';
import { applySpellTimedEffect } from '@/lib/utils/abilities/engine/effects/opposing-spells';
import { effectSource } from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { Effect, Flat, StaticEffect } from '@/lib/utils/abilities/schema';
import {
    DAMAGE_FILTER_KINDS,
    ROLL_STATS,
    STAT_KEYS,
    statFlag,
} from '@/lib/utils/abilities/schema/kinds';
import { seg, type Segment } from '@/lib/utils/abilities/segments';
import { effectName } from '@/lib/utils/battle/common/terms';
import { durationRef } from '@/lib/utils/duration/format';
import { withScaleNames } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function stripTiming(effect: StaticEffect): StaticEffect {
    const { duration: _d, target: _t, ...rest } = effect;

    return rest as StaticEffect;
}

function frozenOnScale(
    effect: StaticEffect,
    owner: BattleParticipant | undefined,
    participants: BattleParticipant[]
): StaticEffect {
    if (
        !owner ||
        effect.kind !== 'modifyStat' ||
        effect.stat !== 'scale' ||
        effect.flat === undefined ||
        typeof effect.flat === 'number'
    )
        return effect;

    return { ...effect, flat: resolveFlat(effect.flat, owner, participants) };
}

// a scale says itself whether fear immunity stops its losses
function isFearLoss(effect: StaticEffect, rules: Ruleset): boolean {
    return (
        effect.kind === 'modifyStat' &&
        (statFlag(effect.stat, 'fearBlock') ||
            (effect.stat === 'scale' &&
                rules.scales.list.some(
                    (s) => s.id === effect.scale && s.fear
                ))) &&
        typeof effect.flat === 'number' &&
        effect.flat < 0
    );
}

const consumeOnOf = (effect: StaticEffect) =>
    effect.kind === 'flag' && 'consumeOn' in effect
        ? effect.consumeOn
        : undefined;

const untilOf = (effect: StaticEffect) =>
    (effect.kind === 'flag' && effect.flag === 'advantage') ||
    effect.kind === 'modifyStat'
        ? effect.until
        : undefined;

export function applyStatic(
    input: EffectApplyInput<StaticEffect>,
    describe: (e: Effect) => LogLine
): EffectApplyResult {
    const { effect, ability, targetIds, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    // a scale reads timed changes as numbers only, so a formula is settled here
    const stripped = frozenOnScale(
        stripTiming(effect),
        owner,
        input.participants
    );

    if (!effect.duration) {
        return {
            participants: input.participants,
            messages: [],
            actionModifiers: targetIds.map((participantId) => ({
                participantId,
                effect: stripped,
            })),
        };
    }

    const rounds = durationRounds(effect.duration, owner, ctx.rng);

    let ps = input.participants;

    const timedKey = `${ability.key}#${input.effectIndex}`;

    const cancelled: LogLine[] = [];

    // race passives fire once per same-race unit but land once per side: keep a single log line
    const alreadyApplied = (id: string) =>
        ability.source?.type === 'race' &&
        !ability.stackable &&
        !!findParticipant(
            input.participants,
            id
        )?.battleData.activeEffects.some(
            (e) =>
                e.abilityKey === timedKey &&
                e.appliedAt.round === ctx.round &&
                e.source?.participantId !== input.ownerId
        );

    const consumeOn = consumeOnOf(effect);

    const until = untilOf(effect);

    const nature = abilityNature(ability.effects);

    const blocked = isFearLoss(stripped, ctx.rules)
        ? targetIds.filter((id) => immuneTo(input.participants, id, 'fear'))
        : [];

    const repeated = new Set(targetIds.filter(alreadyApplied));

    const link =
        'linkedToCondition' in effect ? effect.linkedToCondition : undefined;

    const unlinked = new Set<string>();

    const anchors = new Map<string, string>();

    for (const id of targetIds) {
        const t = findParticipant(input.participants, id);

        const anchor = t && linkAnchor(link, t, ability.key, input.ownerId);

        if (anchor === null || (link !== undefined && !t)) unlinked.add(id);
        else if (anchor) anchors.set(id, anchor);
    }

    for (const id of targetIds.filter(
        (t) => !blocked.includes(t) && !unlinked.has(t)
    )) {
        ps = updateParticipant(ps, id, (target) => {
            const { participant, removed } = applySpellTimedEffect(
                target,
                {
                    timedKey,
                    source: effectSource(owner, ability),
                    name: ability.name,
                    type:
                        nature ??
                        (target.basicInfo.side === owner?.basicInfo.side
                            ? 'buff'
                            : 'debuff'),
                    rounds,
                    stackable: ability.stackable === true,
                    maxStacks: ability.maxStacks,
                    abilityEffects: [stripped],
                    ...(anchors.has(id) && { linkedTo: anchors.get(id) }),
                    ...(consumeOn && { consumeOn }),
                    ...(until && { until }),
                },
                ctx.round
            );

            for (const e of removed)
                cancelled.push(
                    textRef('abilityText.log.cancelsEffect', {
                        ability: abilityLabel(ability),
                        effect: effectName(e),
                        target: target.basicInfo.name,
                    })
                );

            return participant;
        });
    }

    const applied = targetIds.filter(
        (t) => !blocked.includes(t) && !repeated.has(t) && !unlinked.has(t)
    );

    const messages: LogLine[] = [
        ...new Map(cancelled.map((line) => [lineKey(line), line])).values(),
        ...(applied.length
            ? [
                  textRef('abilityText.log.applied', {
                      ability: abilityLabel(ability),
                      effect: describe(
                          withScaleNames(effect, ctx.rules.scales.list)
                      ),
                      target: participantNames(ps, applied),
                      rounds: durationRef(rounds),
                  }),
              ]
            : []),
    ];

    if (blocked.length)
        messages.push(
            textRef('abilityText.log.immune', {
                ability: abilityLabel(ability),
                target: participantNames(ps, blocked),
            })
        );

    return { participants: ps, messages };
}

const VALUE_FIELDS: readonly FieldMeta[] = [
    { name: 'flat', input: 'flat', optional: true },
    {
        name: 'percent',
        input: 'flat',
        optional: true,
        visibleWhen: (e) => e.stat !== 'scale',
    },
];

export const modifyStatFields: readonly FieldMeta[] = [
    {
        name: 'stat',
        input: 'select',
        options: STAT_KEYS.map((value) => ({ value })),
    },
    {
        name: 'scale',
        input: 'scale',
        visibleWhen: (e) => e.stat === 'scale',
    },
    ...VALUE_FIELDS,
    { name: 'linkedToCondition', input: 'toggle', optional: true },
    {
        name: 'atLeast',
        input: 'number',
        optional: true,
        visibleWhen: (e) =>
            [...ABILITY_KEYS, 'armor', 'speed'].includes(String(e.stat)),
    },
    {
        name: 'attackKind',
        input: 'select',
        optional: true,
        options: [{ value: AttackType.MELEE }, { value: AttackType.RANGED }],
        visibleWhen: (e) => e.stat === 'attackBonus',
    },
    {
        name: 'saveAbility',
        input: 'select',
        optional: true,
        options: ABILITY_KEYS.map((value) => ({ value })),
        visibleWhen: (e) => e.stat === 'savingThrow',
    },
    {
        name: 'skill',
        input: 'select',
        optional: true,
        options: SKILL_KEYS.map((value) => ({ value })),
        visibleWhen: (e) => e.stat === 'checkBonus',
    },
    {
        name: 'checkAbility',
        input: 'select',
        optional: true,
        options: ABILITY_KEYS.map((value) => ({ value })),
        visibleWhen: (e) => e.stat === 'checkBonus',
    },
    {
        name: 'spellLevels',
        input: 'numberList',
        visibleWhen: (e) => e.stat === 'spellSlots',
    },
    {
        name: 'roll',
        input: 'text',
        optional: true,
        visibleWhen: (e) =>
            (ROLL_STATS as readonly string[]).includes(String(e.stat)),
    },
    TARGET_FIELD,
    DURATION_FIELD,
    {
        name: 'until',
        input: 'select',
        optional: true,
        options: [{ value: 'turnEnd' }],
    },
];

export const damageBonusFields: readonly FieldMeta[] = [
    {
        name: 'filter.kind',
        input: 'select',
        options: DAMAGE_FILTER_KINDS.map((value) => ({ value })),
    },
    { name: 'filter.school', input: 'text', optional: true },
    ...VALUE_FIELDS,
    { name: 'roll', input: 'text', optional: true },
    { name: 'perMark', input: 'text', optional: true },
    TARGET_FIELD,
    DURATION_FIELD,
];

function valueSegment(e: {
    flat?: Flat | { spellRoll: number };
    percent?: Flat;
    roll?: string;
}): Segment {
    const items = [
        e.flat !== undefined ? flatSegment(e.flat) : null,
        e.percent !== undefined ? percentSegment(e.percent) : null,
        e.roll !== undefined
            ? seg('summary.effects.rollBonus', {
                  dice: e.roll.startsWith('-')
                      ? e.roll
                      : `+${e.roll.replace(/^\+/, '')}`,
              })
            : null,
    ].filter((x): x is Segment => !!x);

    return seg('summary.text', { value: { join: ' ', items } });
}

export function describeModifyStat(
    e: Extract<Effect, { kind: 'modifyStat' }>
): Segment[] {
    // a change of a scale reads as the scale itself: "Morale +2"
    const stat =
        e.stat === 'scale' ? scaleSegment(e.scale) : statSegment(e.stat);

    if (e.atLeast !== undefined)
        return [
            seg('summary.effects.statAtLeast', {
                stat,
                n: e.atLeast,
            }),
        ];

    const scope = [e.skill, e.checkAbility].filter(Boolean).join(', ');

    return [
        seg('summary.effects.stat', {
            stat,
            hasScope: scope ? 'yes' : 'no',
            ...(scope && { scope }),
            hasLevels: e.spellLevels ? 'yes' : 'no',
            ...(e.spellLevels && { levels: e.spellLevels.join(', ') }),
            value: valueSegment(e),
        }),
    ];
}

export function describeDamageBonus(
    e: Extract<Effect, { kind: 'damageBonus' }>
): Segment[] {
    return [
        seg('summary.effects.damageBonus', {
            filter: damageFilterSegment(e.filter.kind),
            hasSchool: e.filter.school ? 'yes' : 'no',
            value: valueSegment(e),
            hasMark: e.perMark ? 'yes' : 'no',
            ...(e.perMark && { mark: e.perMark }),
        }),
    ];
}
