import { describeCondition } from '../condition-describe';
import { DURATION_FIELD, TARGET_FIELD } from '../fields';
import { limitsSegments } from '../labels';
import { describeTrigger } from '../triggers';
import { CLEANSE_ROW } from './state/cleanse-row';
import { MAGIC_POOL_ROWS } from './state/magic-pool';
import { SLOT_EFFECT_ROWS } from './state/slot-rows';
import { applyChangeScale, describeChangeScale } from './change-scale';
import { applyCheck, describeCheck } from './check';
import {
    applyBreakConcentration,
    describeBreakConcentration,
} from './concentration';
import { describeEmitLight } from './emit-light';
import {
    applyForcedAction,
    describeForcedAction,
} from './forced';
import { applyFreeStrike, describeFreeStrike } from './free-strike';
import { applyManeuver, describeManeuver } from './maneuver';
import { MODULE_EFFECT_ROWS } from './module-effect-rows';
import { isEffectInSystem } from './ownership';
import { applyRandomOf, describeRandomOf, RANDOM_OF_FIELDS } from './random-of';
import { applyHelp } from './state';
import {
    applyStatic,
    damageBonusFields,
    describeDamageBonus,
    describeModifyStat,
    modifyStatFields,
} from './static';
import { applyStrikeBack, describeStrikeBack } from './strike-back';
import { SUMMON_EFFECT_ROWS } from './summon-rows';
import { SYSTEM_EFFECT_OWNERSHIP, SYSTEM_EFFECT_ROWS } from './system-rows';
import type {
    EffectApplyInput,
    EffectApplyResult,
    EffectDefinition,
} from './types';
import { applyWhen } from './when';

import type { Translator } from '@/lib/i18n/translate/translator';
import { CONTROL_EFFECT_ROWS } from '@/lib/utils/abilities/registry/effects/control/rows';
import { applyExtraTurn } from '@/lib/utils/abilities/registry/effects/extra-turn';
import { describeFlag, FLAG_FIELDS, FLAG_KEYS, FLAG_OPTIONS } from '@/lib/utils/abilities/registry/effects/flags/flags';
import { HP_EFFECT_ROWS } from '@/lib/utils/abilities/registry/effects/hp/hp-rows';
import { PUSH_FIELDS } from '@/lib/utils/abilities/registry/effects/hp/push-dot-fields';
import { MARK_EFFECT_ROWS } from '@/lib/utils/abilities/registry/effects/marks/mark-rows';
import { applyLeaveMap, describeLeaveMap } from '@/lib/utils/abilities/registry/effects/movement/leave-map';
import { LEAVE_MAP_FIELDS } from '@/lib/utils/abilities/registry/effects/movement/leave-map-fields';
import { describeMovementMode } from '@/lib/utils/abilities/registry/effects/movement/movement-mode';
import { applyPush, describePush } from '@/lib/utils/abilities/registry/effects/movement/push';
import { describeSpellOnly, isSpellOnlyEffect } from '@/lib/utils/abilities/registry/effects/spell-only/describe';
import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import type {
    Ability,
    AnyEffect,
    Effect,
    EffectKind,
} from '@/lib/utils/abilities/schema';
import {
    FORCED_ACTIONS,
    MANEUVERS,
    MOVEMENT_MODES,
    SCALE_OPS,
} from '@/lib/utils/abilities/schema/kinds';
import type { ModuleEffectKind } from '@/lib/utils/abilities/schema/module-effects';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';
import {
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
    ...HP_EFFECT_ROWS,
    ...CONTROL_EFFECT_ROWS,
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
    ...SLOT_EFFECT_ROWS,
    ...MAGIC_POOL_ROWS,
    ...MARK_EFFECT_ROWS,
    ...SUMMON_EFFECT_ROWS,
    cleanse: CLEANSE_ROW,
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
        fields: PUSH_FIELDS,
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
        fields: LEAVE_MAP_FIELDS,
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
    changeScale: {
        kind: 'changeScale',
        static: false,
        fields: [
            { name: 'scale', input: 'scale' },
            {
                name: 'op',
                input: 'select',
                options: SCALE_OPS.map((value) => ({ value })),
            },
            { name: 'amount', input: 'amount' },
            TARGET_FIELD,
        ],
        describe: describeChangeScale,
        apply: applyChangeScale,
    },
    check: {
        kind: 'check',
        static: false,
        fields: [
            { name: 'dice', input: 'text' },
            { name: 'bonus', input: 'flat', optional: true },
            { name: 'atLeast', input: 'flat' },
            { name: 'success', input: 'effects' },
            { name: 'failure', input: 'effects', optional: true },
            {
                name: 'criticalSuccess',
                input: 'effects',
                optional: true,
                needsDegrees: true,
            },
            {
                name: 'criticalFailure',
                input: 'effects',
                optional: true,
                needsDegrees: true,
            },
            { name: 'scale', input: 'scale', optional: true },
            TARGET_FIELD,
        ],
        describe: (e) => describeCheck(e, describeEffect),
        apply: (i) => applyCheck(i, applyEffect),
    },
    extraTurn: {
        kind: 'extraTurn',
        static: false,
        fields: [TARGET_FIELD],
        describe: () => [seg('summary.effects.extraTurn')],
        apply: applyExtraTurn,
    },
    strikeBack: {
        kind: 'strikeBack',
        static: false,
        fields: [{ name: 'usesReaction', input: 'toggle' }],
        describe: describeStrikeBack,
        apply: applyStrikeBack,
    },
    freeStrike: {
        kind: 'freeStrike',
        static: false,
        fields: [{ name: 'usesReaction', input: 'toggle' }],
        describe: describeFreeStrike,
        apply: applyFreeStrike,
    },
    randomOf: {
        kind: 'randomOf',
        static: false,
        fields: RANDOM_OF_FIELDS,
        describe: (e) => describeRandomOf(e, describeEffect),
        apply: (i) => applyRandomOf(i, applyEffect),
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
            { name: 'spendReaction', input: 'toggle', optional: true },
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

    return def.apply(input);
}

export function describeEffect(effect: Effect | SpellEffect): Segment[] {
    if (isSpellOnlyEffect(effect))
        return describeSpellOnly(effect, describeEffect);

    const def = EFFECT_REGISTRY[effect.kind] as
        | EffectDefinition<EffectKind>
        | undefined;

    return def
        ? def.describe(effect)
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
