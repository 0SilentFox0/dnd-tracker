import { isEffectInComposition } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import { valueAt } from '@/lib/utils/rules/builder/group-view';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import {
    type MechanicTag,
    SYSTEM_META,
    type SystemMeta,
} from '@/lib/utils/rules/systems/meta';

export interface MechanicConflict {
    code:
        | 'extraTurnTwice'
        | 'strikeBackTwice'
        | 'strikeBackUnlimited'
        | 'freeStrikeTwice'
        | 'effectOff';
    mechanicIds: string[];
    /** Module id for the label `gameTerms.module.<id>.name` */
    module?: string;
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

/** A module in the composition whose switch is not off */
function activeModules(rules: Ruleset): SystemMeta[] {
    const { modules } = composition(rules.system);

    const metas: readonly SystemMeta[] = SYSTEM_META;

    return metas.filter(
        (meta) =>
            modules.includes(meta.module) &&
            (!meta.switchedBy || valueAt(rules, meta.switchedBy) !== false)
    );
}

/** Two sources of the same thing for the same participants */
function twiceOf(
    tag: MechanicTag,
    enabled: readonly CustomMechanic[],
    modules: readonly SystemMeta[]
): MechanicConflict[] {
    const granting = enabled.filter((m) => grants(m, tag));

    if (granting.length === 0) return [];

    const code = TWICE[tag];

    const twice = granting.filter((a) =>
        granting.some((b) => a !== b && overlaps(a, b))
    );

    const byModules = modules
        .filter((meta) => meta.provides?.includes(tag))
        .map((meta) => ({
            code,
            mechanicIds: idsOf(granting),
            module: meta.module,
        }));

    return twice.length > 0
        ? [{ code, mechanicIds: idsOf(twice) }, ...byModules]
        : byModules;
}

/** Warnings about the mechanics of a ruleset; saving is never blocked */
export function mechanicConflicts(rules: Ruleset): MechanicConflict[] {
    const enabled = rules.customMechanics.list.filter((m) => m.enabled);

    if (enabled.length === 0) return [];

    const modules = activeModules(rules);

    const found: MechanicConflict[] = [
        ...twiceOf('extraTurn', enabled, modules),
        ...twiceOf('strikeBack', enabled, modules),
        ...twiceOf('freeStrike', enabled, modules),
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
