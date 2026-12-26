import { EFFECT_REGISTRY } from '@/lib/utils/abilities/registry/effects';
import { MODULE_EFFECT_DEFAULTS } from '@/lib/utils/abilities/registry/effects/module-effect-rows';
import { activeIds } from '@/lib/utils/abilities/registry/effects/ownership';
import {
    isSystemEffectKind,
    SYSTEM_EFFECT_DEFAULTS,
    SYSTEM_EFFECT_ROWS,
} from '@/lib/utils/abilities/registry/effects/system-rows';
import { onAbilityInstall } from '@/lib/utils/abilities/registry/install';
import { triggerDefinition } from '@/lib/utils/abilities/registry/triggers';
import {
    type Ability,
    type AnyEffect,
    type Effect,
    type EffectKind,
    isActionScopedTrigger,
    isStaticEffect,
    type Trigger,
    type TriggerEvent,
} from '@/lib/utils/abilities/schema';
import { allowsCheck } from '@/lib/utils/abilities/schema/effects/check-triggers';
import {
    hasCheck,
    hasStrikeBack,
} from '@/lib/utils/abilities/schema/effects/nested-effects';
import { allowsStrikeBack } from '@/lib/utils/abilities/schema/effects/strike-back-triggers';
import {
    PASSIVE_TARGETS,
    STAT_KEYS,
    type StatKey,
} from '@/lib/utils/abilities/schema/kinds';
import type { ModuleEffectKind } from '@/lib/utils/abilities/schema/module-effects';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';
import type { Composition } from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import { vocabOwner } from '@/lib/utils/rules/systems/vocab';

const STATIC_KINDS: EffectKind[] = [
    'modifyStat',
    'damageBonus',
    'flag',
    'note',
];

const ALL_KINDS: EffectKind[] = [];

const PASSIVE_KINDS: EffectKind[] = [];

onAbilityInstall(() => {
    ALL_KINDS.length = 0;

    PASSIVE_KINDS.length = 0;

    PASSIVE_KINDS.push(
        ...STATIC_KINDS,
        ...SYSTEM_EFFECT_ROWS.filter(
            (r) => r.row.static && r.row.pickable !== false
        ).map((r) => r.kind as EffectKind)
    );

    ALL_KINDS.push(
        ...(Object.keys(EFFECT_REGISTRY) as EffectKind[]).filter(
            (k) =>
                (EFFECT_REGISTRY[k] as { pickable?: false }).pickable !==
                    false && !isSystemEffectKind(k)
        )
    );
});

const REST_KINDS = ['tempHp', 'heal', 'restoreSpellSlot'] as const;

export function allowedEffectKinds(trigger: Trigger): EffectKind[] {
    if (trigger.event === 'passive') return PASSIVE_KINDS;

    if (trigger.event === 'rest') return [...REST_KINDS];

    const kinds = ALL_KINDS.filter(
        (k) =>
            (k !== 'forcedAction' || trigger.event === 'turnStart') &&
            (k !== 'check' || allowsCheck(trigger)) &&
            (k !== 'strikeBack' || allowsStrikeBack(trigger)) &&
            (k !== 'freeStrike' || trigger.event === 'opportunity')
    );

    return trigger.event === 'bonusAction' || trigger.event === 'action'
        ? kinds
        : kinds.filter((k) => k !== 'summon' && k !== 'maneuver');
}

/** Stats of core the base has a use for, plus those of modules active in the composition */
export function statsInComposition(c: Composition): StatKey[] {
    const active = activeIds(c);

    const omitted = new Set(
        (SYSTEM_META as readonly SystemMeta[]).flatMap((m) =>
            active.has(m.module) ? (m.omitsStats ?? []) : []
        )
    );

    return STAT_KEYS.filter((k) => {
        const owner = vocabOwner('abilityStats', k);

        return (
            !omitted.has(k) && (owner === undefined || active.has(owner))
        );
    });
}

type WithoutKind<T> = T extends unknown ? Omit<T, 'kind'> : never;

const BASE_DEFAULTS: {
    [K in Exclude<
        EffectKind,
        SystemEffect['kind'] | ModuleEffectKind
    >]: WithoutKind<Extract<AnyEffect, { kind: K }>>;
} = {
    modifyStat: { stat: 'armor', flat: 1 },
    damageBonus: { filter: { kind: 'all' }, percent: 10 },
    flag: { flag: 'advantage', attackKind: 'all' },
    note: { text: '' },
    grantAction: { refreshAction: true },
    dealDamage: { amount: '1d6', target: 'eventTarget' },
    heal: { amount: '1d8' },
    tempHp: { amount: '1d8' },
    maxHpBoost: { amount: 5 },
    dot: {
        damagePerRound: '1d4',
        damageType: 'bleed',
        duration: { rounds: 2 },
        target: 'eventTarget',
    },
    hot: {
        healPerRound: '1d4',
        duration: { rounds: 2 },
        target: 'eventTarget',
    },
    berserk: {
        damageBonusPercent: 50,
        duration: { rounds: 1 },
        target: 'eventTarget',
    },
    charm: { duration: { rounds: 1 }, target: 'eventTarget' },
    applyCondition: {
        condition: 'no_reaction',
        duration: { rounds: 1 },
        target: 'eventTarget',
    },
    restoreSpellSlot: { count: 1 },
    restoreSpellSlotLevels: {
        budget: { formula: 'ceil(class_level / 2)' },
        maxSlotLevel: 5,
    },
    drainSpellSlot: { count: 1, target: 'eventTarget' },
    changeMana: { op: 'add', amount: 1 },
    cleanse: {},
    removeMark: { markId: 'mark', target: 'self' },
    repeatSave: { target: 'self', match: 'grant' },
    endEffect: { target: 'self', match: 'grant' },
    copySpellBuffs: {},
    summon: { tier: 1 },
    raiseDead: { hpPercent: 50, target: 'eventTarget' },
    guard: { percent: 50, duration: { rounds: 2 }, target: 'eventTarget' },
    mark: { markId: 'mark', duration: { rounds: 2 }, target: 'eventTarget' },
    maneuver: { maneuver: 'fireBurst', percentOfAttack: 50 },
    help: { target: 'eventTarget' },
    push: { feet: 10, from: 'caster', target: 'eventTarget' },
    movementMode: { mode: 'fly' },
    emitLight: { bright: 20, dim: 20 },
    leaveMap: { mode: 'banish', duration: { rounds: 1 } },
    when: {
        if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
        then: [{ kind: 'heal', amount: '1d4' }],
        target: 'eventTarget',
    },
    check: {
        dice: '1d10',
        atLeast: 6,
        success: [{ kind: 'heal', amount: '1d4' }],
    },
    extraTurn: {},
    strikeBack: { usesReaction: true },
    freeStrike: { usesReaction: true },
    forcedAction: { action: 'flee' },
    breakConcentration: {},
    changeScale: { scale: 'fatigue', op: 'add', amount: 1 },
    randomOf: {
        options: [
            { kind: 'heal', amount: '1d4' },
            { kind: 'heal', amount: '1d6' },
        ],
    },
};

const EFFECT_DEFAULTS = { ...BASE_DEFAULTS } as {
    [K in EffectKind]: WithoutKind<Extract<AnyEffect, { kind: K }>>;
};

onAbilityInstall(() => {
    Object.assign(
        EFFECT_DEFAULTS,
        SYSTEM_EFFECT_DEFAULTS,
        MODULE_EFFECT_DEFAULTS
    );
});

const baseEffect = (kind: EffectKind, noteText: string): Effect =>
    ({
        kind,
        ...structuredClone(EFFECT_DEFAULTS[kind]),
        ...(kind === 'note' && { text: noteText }),
    }) as Effect;

function fitToTrigger(effect: Effect, trigger: Trigger): Effect {
    if (trigger.event === 'passive') {
        // keep incompatible effects intact so validation names the real problem instead of a missing field
        if (
            effect.kind !== 'note' &&
            effect.kind !== 'movementMode' &&
            effect.kind !== 'emitLight' &&
            !isStaticEffect(effect)
        )
            return effect;

        const next = { ...effect } as Record<string, unknown>;

        delete next.duration;

        if (
            typeof next.target === 'string' &&
            !PASSIVE_TARGETS.has(next.target)
        )
            delete next.target;

        return next as Effect;
    }

    if (
        isStaticEffect(effect) &&
        !effect.duration &&
        !isActionScopedTrigger(trigger)
    )
        return { ...effect, duration: { rounds: 1 } };

    return effect;
}

export function newEffect(
    kind: EffectKind,
    trigger: Trigger,
    noteText = ''
): Effect {
    return fitToTrigger(baseEffect(kind, noteText), trigger);
}

export function changeEffectKind(
    effect: Effect,
    kind: EffectKind,
    trigger: Trigger,
    noteText = ''
): Effect {
    const next = baseEffect(kind, noteText) as Record<string, unknown>;

    const old = effect as Record<string, unknown>;

    if (
        'target' in old &&
        old.target !== undefined &&
        kind !== 'note' &&
        kind !== 'randomOf'
    )
        next.target = old.target;

    return fitToTrigger(next as Effect, trigger);
}

export function newTrigger(event: TriggerEvent): Trigger {
    switch (event) {
        case 'attack':
            return { event, phase: 'before', role: 'attacker' };
        case 'rest':
            return { event, kind: 'any' };
        case 'hit':
            return { event, role: 'attacker' };
        case 'miss':
            return { event, role: 'attacker' };
        case 'damageTaken':
            return { event, role: 'target' };
        case 'healed':
            return { event, role: 'target' };
        case 'checkResolved':
            return { event, scale: 'fatigue', result: 'any', whose: 'self' };
        case 'saveResolved':
            return { event, result: 'any', role: 'saver' };
        case 'moved':
            return { event, cause: 'any' };
        case 'kill':
            return { event, role: 'killer' };
        case 'spellCast':
            return { event, phase: 'after', role: 'caster' };
        case 'reaction':
            return { event, on: 'hitAgainst' };
        case 'opportunity':
            return { event, on: 'any' };
        default:
            return { event, ...triggerDefinition(event)?.defaults } as Trigger;
    }
}

// an attack starts "before", where neither a check nor a strike back can run
function triggerFor(event: TriggerEvent, ability: Ability): Trigger {
    const trigger = newTrigger(event);

    const strikes = hasStrikeBack(ability.effects);

    if (trigger.event === 'attack' && (strikes || hasCheck(ability.effects)))
        return {
            ...trigger,
            phase: 'after',
            ...(strikes && { role: 'target' }),
        };

    return strikes && (trigger.event === 'hit' || trigger.event === 'miss')
        ? { ...trigger, role: 'target' }
        : trigger;
}

export function changeTriggerEvent(
    ability: Ability,
    event: TriggerEvent
): Ability {
    const trigger = triggerFor(event, ability);

    const { limits, maxTargets, targetSide, stackable, maxStacks, ...rest } =
        ability;

    const button = event === 'bonusAction' || event === 'action';

    return {
        ...rest,
        ...(event !== 'passive' && limits && { limits }),
        ...(event !== 'passive' && stackable && { stackable }),
        ...(event !== 'passive' &&
            stackable &&
            maxStacks !== undefined && { maxStacks }),
        ...(button && maxTargets !== undefined && { maxTargets }),
        ...(button && targetSide !== undefined && { targetSide }),
        trigger,
        effects: ability.effects.map((e) => fitToTrigger(e, trigger)),
    };
}

export function withFreshIds(list: Ability[], taken: string[]): Ability[] {
    const used = new Set(taken);

    let n = 1;

    return list.map((a) => {
        while (used.has(`a${n}`)) n++;

        const id = `a${n}`;

        used.add(id);

        return { ...a, id };
    });
}
