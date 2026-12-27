import { isEffectInComposition } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import type { MechanicTag } from '@/lib/utils/rules/systems/meta';

export interface MechanicConflict {
    code:
        | 'extraTurnTwice'
        | 'strikeBackTwice'
        | 'strikeBackUnlimited'
        | 'freeStrikeTwice'
        | 'effectOff';
    mechanicIds: string[];
}

const TWICE: Record<MechanicTag, MechanicConflict['code']> = {
    extraTurn: 'extraTurnTwice',
    strikeBack: 'strikeBackTwice',
    freeStrike: 'freeStrikeTwice',
};

const LIMITS = ['perRound', 'perTurn', 'perBattle', 'cooldownRounds'] as const;

const flatten = (effects: readonly { kind: string }[]): AnyEffect[] =>
    effects.flatMap((e) => [
        e as AnyEffect,
        ...flatten(nestedEffects(e) ?? []),
    ]);

const grants = (m: CustomMechanic, kind: MechanicTag) =>
    flatten(m.ability.effects).some((e) => e.kind === kind);

const unlimited = (m: CustomMechanic) =>
    !LIMITS.some((key) => m.ability.limits?.[key] !== undefined) &&
    flatten(m.ability.effects).some(
        (e) => e.kind === 'strikeBack' && !e.usesReaction
    );

const overlaps = (a: CustomMechanic, b: CustomMechanic) =>
    a.appliesTo === 'all' ||
    b.appliesTo === 'all' ||
    a.appliesTo === b.appliesTo;

const idsOf = (list: readonly CustomMechanic[]) => list.map((m) => m.id);

/** Two free strikes meet only over the same opportunity */
function meet(a: CustomMechanic, b: CustomMechanic): boolean {
    const [x, y] = [a.ability.trigger, b.ability.trigger];

    if (x.event !== 'opportunity' || y.event !== 'opportunity') return true;

    return x.on === 'any' || y.on === 'any' || x.on === y.on;
}

/** Two sources of the same thing for the same participants */
function twiceOf(
    tag: MechanicTag,
    enabled: readonly CustomMechanic[]
): MechanicConflict[] {
    const granting = enabled.filter((m) => grants(m, tag));

    const twice = granting.filter((a) =>
        granting.some((b) => a !== b && overlaps(a, b) && meet(a, b))
    );

    return twice.length > 0
        ? [{ code: TWICE[tag], mechanicIds: idsOf(twice) }]
        : [];
}

/** Warnings about the mechanics of a ruleset; saving is never blocked */
export function mechanicConflicts(rules: Ruleset): MechanicConflict[] {
    const enabled = rules.customMechanics.list.filter((m) => m.enabled);

    if (enabled.length === 0) return [];

    const found: MechanicConflict[] = [
        ...twiceOf('extraTurn', enabled),
        ...twiceOf('strikeBack', enabled),
        ...twiceOf('freeStrike', enabled),
    ];

    const endless = enabled.filter(unlimited);

    if (endless.length > 0)
        found.push({
            code: 'strikeBackUnlimited',
            mechanicIds: idsOf(endless),
        });

    const active = composition(rules.system);

    const off = enabled.filter((m) =>
        flatten(m.ability.effects).some(
            (e) => !isEffectInComposition(e, active, SYSTEM_EFFECT_OWNERSHIP)
        )
    );

    if (off.length > 0)
        found.push({ code: 'effectOff', mechanicIds: idsOf(off) });

    return found;
}
