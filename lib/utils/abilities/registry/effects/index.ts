import { describeCondition } from '../conditions';
import { DURATION_FIELD, type FieldMeta, TARGET_FIELD } from '../fields';
import {
    conditionKeysAll,
    conditionKeySegment,
    limitsSegments,
} from '../labels';
import { describeTrigger } from '../triggers';
import {
    applyBreakConcentration,
    describeBreakConcentration,
} from './concentration';
import {
    applyBerserk,
    applyCharm,
    describeBerserk,
    describeCharm,
} from './control';
import { applyCopySpellBuffs } from './copy-buffs';
import { describeSpellOnly, isSpellOnlyEffect } from './describe-spell-only';
import { matchParams } from './effect-match';
import { describeEmitLight } from './emit-light';
import { applyEndEffect, applyRepeatSave } from './end-effects';
import { describeFlag, FLAG_FIELDS, FLAG_KEYS, FLAG_OPTIONS } from './flags';
import {
    applyForcedAction,
    describeForcedAction,
    pickWeighted,
} from './forced';
import {
    applyDealDamage,
    applyDot,
    applyHeal,
    applyHot,
    applyMaxHpBoost,
    applyTempHp,
    describeDealDamage,
    describeDot,
    describeHeal,
    describeHot,
    describeMaxHpBoost,
    describeTempHp,
} from './hp';
import { applyLeaveMap, describeLeaveMap } from './leave-map';
import { applyManeuver, describeManeuver } from './maneuver';
import { MODULE_EFFECT_ROWS } from './module-effect-rows';
import { describeMovementMode } from './movement-mode';
import { isEffectInSystem } from './ownership';
import { applyPush, describePush } from './push';
import {
    applyCleanse,
    applyCondition,
    applyDrainSpellSlot,
    applyGrantAction,
    applyGuard,
    applyHelp,
    applyMark,
    applyRemoveMark,
    applyRestoreSpellSlot,
    describeGrantAction,
} from './state';
import {
    applyStatic,
    damageBonusFields,
    describeDamageBonus,
    describeModifyStat,
    modifyStatFields,
} from './static';
import {
    applyRaiseDead,
    applySummon,
    describeRaiseDead,
    describeSummon,
} from './summon';
import { SYSTEM_EFFECT_OWNERSHIP, SYSTEM_EFFECT_ROWS } from './system-rows';
import type { EffectApplyInput, EffectApplyResult } from './types';
import { applyWhen } from './when';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { textRef } from '@/lib/i18n/text-ref';
import type { Translator } from '@/lib/i18n/translator';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/targets';
import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import type {
    Ability,
    AnyEffect,
    Effect,
    EffectKind,
} from '@/lib/utils/abilities/schema';
import {
    CONDITION_ENDS_ON,
    FORCED_ACTIONS,
    isMechanicalConditionKey,
    LEAVE_MAP_MODES,
    MANEUVERS,
    MOVEMENT_MODES,
    RESTRICTED_ACTION_KINDS,
} from '@/lib/utils/abilities/schema/kinds';
import type { ModuleEffectKind } from '@/lib/utils/abilities/schema/module-effects';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';
import {
    durationOf,
    durationSeg,
    joinSegments,
    seg,
    type Segment,
    segmentsLine,
} from '@/lib/utils/abilities/segments';
import { STATBLOCK_NOTE } from '@/lib/utils/abilities/statblock-note';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

export type { EffectApplyInput, EffectApplyResult };

// movementMode/emitLight ride the static timed path but sit outside StaticEffect (collectModifiers reads flat/percent)
const applyTimedStatic = (
    i: EffectApplyInput<Extract<AnyEffect, { kind: 'movementMode' | 'emitLight' }>>
) => applyStatic(i as never, describeEffectText);

interface EffectDefinition<K extends EffectKind> {
    kind: K;
    static: boolean;
    pickable?: false;
    fields: readonly FieldMeta[];
    describe: (e: Extract<AnyEffect, { kind: K }>) => Segment[];
    apply: (
        input: EffectApplyInput<Extract<AnyEffect, { kind: K }>>
    ) => EffectApplyResult;
}

const AMOUNT: FieldMeta = { name: 'amount', input: 'amount' };

const REQUIRED_DURATION: FieldMeta = { ...DURATION_FIELD, optional: false };

const BASE_EFFECT_REGISTRY: {
    [K in Exclude<
        EffectKind,
        SystemEffect['kind'] | ModuleEffectKind
    >]: EffectDefinition<K>;
} = {
    modifyStat: {
        kind: 'modifyStat',
        static: true,
        fields: modifyStatFields,
        describe: describeModifyStat,
        apply: (i) => applyStatic(i, describeEffectText),
    },
    damageBonus: {
        kind: 'damageBonus',
        static: true,
        fields: damageBonusFields,
        describe: describeDamageBonus,
        apply: (i) => applyStatic(i, describeEffectText),
    },
    flag: {
        kind: 'flag',
        static: true,
        fields: [
            {
                name: 'flag',
                input: 'select',
                options: FLAG_OPTIONS,
            },
            TARGET_FIELD,
            DURATION_FIELD,
        ],
        describe: describeFlag,
        apply: (i) => applyStatic(i, describeEffectText),
    },
    note: {
        kind: 'note',
        static: true,
        fields: [{ name: 'text', input: 'text' }],
        describe: (e) => [
            e.text === STATBLOCK_NOTE
                ? seg('summary.effects.noteStatblock')
                : seg(
                      /\bDM\b/.test(e.text)
                          ? 'summary.effects.noteDm'
                          : 'summary.effects.note',
                      { text: e.text }
                  ),
        ],
        apply: (i) => ({
            participants: i.participants,
            messages: [`📜 ${i.ability.name}: ${i.effect.text}`],
        }),
    },
    dealDamage: {
        kind: 'dealDamage',
        static: false,
        fields: [
            AMOUNT,
            { name: 'damageType', input: 'text', optional: true },
            { name: 'killIfHpAtMost', input: 'number', optional: true },
            { name: 'falloff', input: 'numberList', optional: true },
            { name: 'byDistance', input: 'distanceDice', optional: true },
            { name: 'delayIfBeyond.feet', input: 'number', optional: true },
            {
                name: 'delayIfBeyond.perRoundFeet',
                input: 'number',
                optional: true,
            },
            TARGET_FIELD,
        ],
        describe: describeDealDamage,
        apply: applyDealDamage,
    },
    heal: {
        kind: 'heal',
        static: false,
        fields: [
            AMOUNT,
            { name: 'revive', input: 'toggle', optional: true },
            { name: 'unlessDamagedBy', input: 'strings', optional: true },
            TARGET_FIELD,
        ],
        describe: describeHeal,
        apply: applyHeal,
    },
    tempHp: {
        kind: 'tempHp',
        static: false,
        fields: [
            AMOUNT,
            { name: 'upcastAmount', input: 'number', optional: true },
            TARGET_FIELD,
        ],
        describe: describeTempHp,
        apply: applyTempHp,
    },
    maxHpBoost: {
        kind: 'maxHpBoost',
        static: false,
        fields: [
            AMOUNT,
            { name: 'upcastAmount', input: 'number', optional: true },
            { name: 'reduce', input: 'toggle', optional: true },
            {
                name: 'fromDamageDealt',
                input: 'toggle',
                optional: true,
                visibleWhen: (e) => e.reduce === true,
            },
            { ...DURATION_FIELD, visibleWhen: (e) => e.reduce === true },
            TARGET_FIELD,
        ],
        describe: describeMaxHpBoost,
        apply: applyMaxHpBoost,
    },
    dot: {
        kind: 'dot',
        static: false,
        fields: [
            { ...AMOUNT, name: 'damagePerRound' },
            { name: 'damageType', input: 'text' },
            { name: 'linkedToCondition', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: describeDot,
        apply: applyDot,
    },
    hot: {
        kind: 'hot',
        static: false,
        fields: [
            { ...AMOUNT, name: 'healPerRound' },
            { name: 'temp', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: describeHot,
        apply: applyHot,
    },
    berserk: {
        kind: 'berserk',
        static: false,
        fields: [
            { name: 'damageBonusPercent', input: 'number' },
            { name: 'affectsHeroes', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: describeBerserk,
        apply: applyBerserk,
    },
    charm: {
        kind: 'charm',
        static: false,
        fields: [
            TARGET_FIELD,
            REQUIRED_DURATION,
            { name: 'affectsHeroes', input: 'toggle', optional: true },
        ],
        describe: describeCharm,
        apply: applyCharm,
    },
    applyCondition: {
        kind: 'applyCondition',
        static: false,
        fields: [
            {
                name: 'condition',
                input: 'select',
                get options() {
                    return conditionKeysAll().map((value) => ({ value }));
                },
            },
            {
                name: 'levels',
                input: 'number',
                optional: true,
                visibleWhen: (v) => v.condition === 'exhaustion',
            },
            {
                name: 'saveEnds',
                input: 'saveEnds',
                optional: true,
                visibleWhen: (v) =>
                    !isMechanicalConditionKey(String(v.condition)),
            },
            {
                name: 'percent',
                input: 'number',
                optional: true,
                visibleWhen: (v) => v.condition === 'skip_action',
            },
            { name: 'breakOnDamage', input: 'toggle', optional: true },
            {
                name: 'breakOnDamageFrom',
                input: 'select',
                optional: true,
                options: [{ value: 'sourceSide' }],
                visibleWhen: (v) => v.breakOnDamage === true,
            },
            {
                name: 'escapeDc',
                input: 'escapeDc',
                optional: true,
                visibleWhen: (v) =>
                    v.condition === 'grappled' || v.condition === 'restrained',
            },
            {
                name: 'endsOn',
                input: 'multiselect',
                optional: true,
                options: CONDITION_ENDS_ON.map((value) => ({ value })),
            },
            { name: 'onlyIfAffected', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: (e) => [
            seg('summary.effects.applyCondition', {
                condition: conditionKeySegment(e.condition),
                hasPercent:
                    e.condition === 'skip_action' && e.percent ? 'yes' : 'no',
                ...(e.condition === 'skip_action' &&
                    e.percent && { percent: e.percent }),
                hasLevels: e.levels ? 'yes' : 'no',
                ...(e.levels && { levels: e.levels }),
                rounds: durationOf(e.duration),
                breakOnDamage: e.breakOnDamage ? 'yes' : 'no',
                breakFrom: e.breakOnDamageFrom ?? 'any',
                hasSave: e.saveEnds ? 'yes' : 'no',
                escape:
                    e.escapeDc === undefined
                        ? 'none'
                        : e.escapeDc === true
                          ? 'caster'
                          : 'fixed',
                ...(typeof e.escapeDc === 'number' && { escapeDc: e.escapeDc }),
                ...(e.saveEnds && {
                    ability: seg(`options.abilities.${e.saveEnds.ability}`),
                }),
                hasTally: e.saveEnds?.tally ? 'yes' : 'no',
                ...(e.saveEnds?.tally && {
                    successes: e.saveEnds.tally.successes,
                    failures: e.saveEnds.tally.failures,
                    hasOnFail: e.saveEnds.tally.onFail?.length ? 'yes' : 'no',
                    onFail: {
                        join: ', ',
                        items: (e.saveEnds.tally.onFail ?? []).map((f) =>
                            conditionKeySegment(f.condition)
                        ),
                    },
                }),
                allyHelp: e.endsOn?.includes('allyHelp') ? 'yes' : 'no',
            }),
        ],
        apply: applyCondition,
    },
    grantAction: {
        kind: 'grantAction',
        static: false,
        fields: [
            { name: 'extraActions', input: 'number', optional: true },
            {
                name: 'only',
                input: 'multiselect',
                optional: true,
                options: RESTRICTED_ACTION_KINDS.map((value) => ({ value })),
                visibleWhen: (v) => !!v.extraActions,
            },
            { name: 'itemAttacks', input: 'number', optional: true },
            { name: 'free', input: 'toggle', optional: true },
            { name: 'refreshAction', input: 'toggle', optional: true },
            { name: 'refreshBonusAction', input: 'toggle', optional: true },
            { name: 'refreshReaction', input: 'toggle', optional: true },
            TARGET_FIELD,
        ],
        describe: describeGrantAction,
        apply: applyGrantAction,
    },
    restoreSpellSlotLevels: {
        kind: 'restoreSpellSlotLevels',
        static: false,
        fields: [
            { name: 'budget', input: 'flat' },
            { name: 'maxSlotLevel', input: 'number' },
        ],
        describe: (e) => [
            seg('summary.effects.restoreSpellSlotLevels', {
                level: e.maxSlotLevel,
            }),
        ],
        apply: (input) => ({ participants: input.participants, messages: [] }),
    },
    restoreSpellSlot: {
        kind: 'restoreSpellSlot',
        static: false,
        fields: [{ name: 'count', input: 'number' }, TARGET_FIELD],
        describe: (e) => [
            seg('summary.effects.restoreSpellSlot', { count: e.count }),
        ],
        apply: applyRestoreSpellSlot,
    },
    drainSpellSlot: {
        kind: 'drainSpellSlot',
        static: false,
        fields: [{ name: 'count', input: 'number' }, TARGET_FIELD],
        describe: (e) => [
            seg('summary.effects.drainSpellSlot', { count: e.count }),
        ],
        apply: applyDrainSpellSlot,
    },
    mark: {
        kind: 'mark',
        static: false,
        fields: [
            { name: 'markId', input: 'text' },
            { ...AMOUNT, optional: true },
            { name: 'positive', input: 'toggle', optional: true },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: (e) => [
            seg('summary.effects.mark', {
                rounds: durationSeg(e.duration.rounds),
            }),
        ],
        apply: applyMark,
    },
    removeMark: {
        kind: 'removeMark',
        static: false,
        fields: [{ name: 'markId', input: 'text' }, TARGET_FIELD],
        describe: () => [seg('summary.effects.removeMark')],
        apply: applyRemoveMark,
    },
    repeatSave: {
        kind: 'repeatSave',
        static: false,
        fields: [{ name: 'match', input: 'match' }, TARGET_FIELD],
        describe: (e) => [
            seg('summary.effects.repeatSave', matchParams(e.match)),
        ],
        apply: applyRepeatSave,
    },
    endEffect: {
        kind: 'endEffect',
        static: false,
        fields: [{ name: 'match', input: 'match' }, TARGET_FIELD],
        describe: (e) => [
            seg('summary.effects.endEffect', matchParams(e.match)),
        ],
        apply: applyEndEffect,
    },
    copySpellBuffs: {
        kind: 'copySpellBuffs',
        static: false,
        fields: [TARGET_FIELD],
        describe: () => [seg('summary.effects.copySpellBuffs')],
        apply: applyCopySpellBuffs,
    },
    guard: {
        kind: 'guard',
        static: false,
        fields: [
            { name: 'percent', input: 'number' },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: (e) => [
            seg('summary.effects.guard', {
                percent: e.percent,
                rounds: durationSeg(e.duration.rounds),
            }),
        ],
        apply: applyGuard,
    },
    summon: {
        kind: 'summon',
        static: false,
        fields: [
            { name: 'unitId', input: 'unit', optional: true },
            { name: 'group', input: 'text', optional: true },
            { name: 'tier', input: 'number', optional: true },
            { name: 'count', input: 'number', optional: true },
            DURATION_FIELD,
            { name: 'startCondition', input: 'text', optional: true },
            { name: 'endsWithCaster', input: 'toggle', optional: true },
            { name: 'scaling.hp', input: 'text', optional: true },
            { name: 'scaling.ac', input: 'text', optional: true },
            { name: 'scaling.attackBonus', input: 'text', optional: true },
            { name: 'scaling.damage', input: 'text', optional: true },
            { name: 'scaling.attacks', input: 'text', optional: true },
        ],
        describe: describeSummon,
        apply: applySummon,
    },
    raiseDead: {
        kind: 'raiseDead',
        static: false,
        fields: [{ name: 'hpPercent', input: 'number' }, TARGET_FIELD],
        describe: describeRaiseDead,
        apply: applyRaiseDead,
    },
    cleanse: {
        kind: 'cleanse',
        static: false,
        fields: [
            { name: 'includeConditions', input: 'toggle', optional: true },
            { name: 'includeBuffs', input: 'toggle', optional: true },
            TARGET_FIELD,
        ],
        describe: (e) => [
            seg('summary.effects.cleanse', {
                includeConditions: e.includeConditions ? 'yes' : 'no',
            }),
        ],
        apply: applyCleanse,
    },
    maneuver: {
        kind: 'maneuver',
        static: false,
        fields: [
            {
                name: 'maneuver',
                input: 'select',
                options: MANEUVERS.map((value) => ({ value })),
            },
            { name: 'percentOfAttack', input: 'number' },
        ],
        describe: describeManeuver,
        apply: applyManeuver,
    },
    help: {
        kind: 'help',
        static: false,
        fields: [TARGET_FIELD],
        describe: () => [seg('summary.effects.help')],
        apply: applyHelp,
    },
    push: {
        kind: 'push',
        static: false,
        fields: [
            { name: 'feet', input: 'number' },
            { name: 'from', input: 'select', options: [{ value: 'caster' }] },
            {
                name: 'mode',
                input: 'select',
                optional: true,
                options: [
                    { value: 'away' },
                    { value: 'toward' },
                    { value: 'toCell' },
                ],
            },
            { name: 'teleport', input: 'toggle', optional: true },
            TARGET_FIELD,
        ],
        describe: describePush,
        apply: applyPush,
    },
    movementMode: {
        kind: 'movementMode',
        static: true,
        fields: [
            {
                name: 'mode',
                input: 'select',
                options: MOVEMENT_MODES.map((value) => ({ value })),
            },
            { name: 'feet', input: 'number', optional: true },
            TARGET_FIELD,
            DURATION_FIELD,
        ],
        describe: describeMovementMode,
        apply: applyTimedStatic,
    },
    leaveMap: {
        kind: 'leaveMap',
        static: false,
        fields: [
            {
                name: 'mode',
                input: 'select',
                options: LEAVE_MAP_MODES.map((value) => ({ value })),
            },
            {
                name: 'escape.ability',
                input: 'select',
                optional: true,
                options: ABILITY_KEYS.map((value) => ({ value })),
            },
            { name: 'escape.dc', input: 'number', optional: true },
            {
                ...AMOUNT,
                name: 'dot.amount',
                optional: true,
                visibleWhen: (v) => v.mode === 'engulfed',
            },
            {
                name: 'dot.damageType',
                input: 'text',
                optional: true,
                visibleWhen: (v) => v.mode === 'engulfed',
            },
            TARGET_FIELD,
            REQUIRED_DURATION,
        ],
        describe: describeLeaveMap,
        apply: applyLeaveMap,
    },
    emitLight: {
        kind: 'emitLight',
        static: true,
        fields: [
            { name: 'bright', input: 'number' },
            { name: 'dim', input: 'number' },
            TARGET_FIELD,
            DURATION_FIELD,
        ],
        describe: describeEmitLight,
        apply: applyTimedStatic,
    },
    when: {
        kind: 'when',
        static: false,
        fields: [
            { name: 'if', input: 'condition' },
            { name: 'then', input: 'effects' },
            { name: 'else', input: 'effects', optional: true },
            TARGET_FIELD,
        ],
        describe: (e) => [
            seg('summary.effects.when', {
                if: describeCondition(e.if),
                then: { join: ', ', items: e.then.flatMap(describeEffect) },
                hasElse: e.else?.length ? 'yes' : 'no',
                else: {
                    join: ', ',
                    items: (e.else ?? []).flatMap(describeEffect),
                },
            }),
        ],
        apply: (i) => applyWhen(i, applyEffect),
    },
    randomOf: {
        kind: 'randomOf',
        static: false,
        fields: [
            { name: 'options', input: 'effects' },
            { name: 'weights', input: 'numberList', optional: true },
        ],
        describe: (e) => {
            const options = e.options.map(describeEffect);

            if (!e.weights)
                return [
                    seg('summary.effects.randomOf', {
                        options: {
                            join: ' / ',
                            items: options.flat(),
                        },
                    }),
                ];

            let from = 1;

            const weights = e.weights;

            const items = options.map((segments, idx) => {
                const to = from + weights[idx] - 1;

                const range = from === to ? `${from}` : `${from}–${to}`;

                from = to + 1;

                return seg('summary.effects.randomOfItem', {
                    range,
                    effect: { join: ', ', items: segments },
                });
            });

            return [
                seg('summary.effects.randomOfWeighted', {
                    sides: from - 1,
                    items: { join: '; ', items },
                }),
            ];
        },
        apply: (i) => {
            const picked = pickWeighted(
                i.effect.options,
                i.effect.weights,
                i.ctx.rng
            );

            const option = picked.option;

            const targetIds =
                'target' in option && option.target
                    ? resolveTargetIds(
                          option.target,
                          i.ownerId,
                          i.event,
                          i.participants,
                          { ...i.ctx, ability: i.ability }
                      )
                    : i.targetIds;

            const r = applyEffect({ ...i, effect: option, targetIds });

            const { roll, sides } = picked;

            return roll === undefined || sides === undefined
                ? r
                : {
                      ...r,
                      messages: [
                          textRef('abilityText.log.randomOfRoll', {
                              ability: i.ability.name,
                              roll,
                              sides,
                          }),
                          ...r.messages,
                      ],
                  };
        },
    },
    forcedAction: {
        kind: 'forcedAction',
        static: false,
        fields: [
            {
                name: 'action',
                input: 'select',
                options: FORCED_ACTIONS.map((value) => ({ value })),
            },
            TARGET_FIELD,
        ],
        describe: describeForcedAction,
        apply: (i) => applyForcedAction(i, applyEffect),
    },
    breakConcentration: {
        kind: 'breakConcentration',
        static: false,
        fields: [
            { name: 'save', input: 'saveAbility', optional: true },
            TARGET_FIELD,
        ],
        describe: describeBreakConcentration,
        apply: applyBreakConcentration,
    },
};

export const EFFECT_REGISTRY = { ...BASE_EFFECT_REGISTRY } as {
    [K in EffectKind]: EffectDefinition<K>;
};

onAbilityInstall(() => {
    Object.assign(
        EFFECT_REGISTRY,
        Object.fromEntries(
            [...SYSTEM_EFFECT_ROWS, ...MODULE_EFFECT_ROWS].map((r) => [
                r.kind,
                r.row,
            ])
        )
    );
});

export function applyEffect(input: EffectApplyInput): EffectApplyResult {
    if (
        !isEffectInSystem(
            input.effect,
            input.ctx.rules.system,
            SYSTEM_EFFECT_OWNERSHIP
        )
    )
        return { participants: input.participants, messages: [] };

    const def = EFFECT_REGISTRY[input.effect.kind] as
        | EffectDefinition<EffectKind>
        | undefined;

    if (!def)
        throw new Error(
            `No effect definition installed for kind: ${String(input.effect.kind)}`
        );

    return def.apply(input as never);
}

export function describeEffect(effect: Effect | SpellEffect): Segment[] {
    if (isSpellOnlyEffect(effect))
        return describeSpellOnly(effect, describeEffect);

    const def = EFFECT_REGISTRY[effect.kind] as
        | EffectDefinition<EffectKind>
        | undefined;

    return def
        ? def.describe(effect as never)
        : [seg('summary.unknownEffect', { kind: String(effect.kind) })];
}

const describeEffectText = (effect: Effect | SpellEffect) =>
    segmentsLine(describeEffect(effect));

export { FLAG_FIELDS, FLAG_KEYS };

export function describeAbilitySegments(a: Ability): Segment[] {
    return [
        ...describeTrigger(a.trigger),
        ...limitsSegments(a.limits),
        ...a.effects.flatMap(describeEffect),
    ];
}

export function describeAbilityText(a: Ability, t: Translator): string {
    return joinSegments(t, describeAbilitySegments(a));
}
