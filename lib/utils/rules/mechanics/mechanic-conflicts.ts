import { isEffectInComposition } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

export interface MechanicConflict {
    code: 'extraTurnTwice' | 'effectOff';
    mechanicIds: string[];
    /** Module id for the label `gameTerms.module.<id>.name` */
    module?: string;
}

const flatten = (effects: readonly { kind: string }[]): AnyEffect[] =>
    effects.flatMap((e) => [
        e as AnyEffect,
        ...flatten(nestedEffects(e) ?? []),
    ]);

const grantsExtraTurn = (m: CustomMechanic) =>
    flatten(m.ability.effects).some((e) => e.kind === 'extraTurn');

const overlaps = (a: CustomMechanic, b: CustomMechanic) =>
    a.appliesTo === 'all' ||
    b.appliesTo === 'all' ||
    a.appliesTo === b.appliesTo;

const idsOf = (list: readonly CustomMechanic[]) => list.map((m) => m.id);

/** Warnings about the mechanics of a ruleset; saving is never blocked */
export function mechanicConflicts(rules: Ruleset): MechanicConflict[] {
    const enabled = rules.customMechanics.list.filter((m) => m.enabled);

    if (enabled.length === 0) return [];

    const found: MechanicConflict[] = [];

    const extra = enabled.filter(grantsExtraTurn);

    const twice = extra.filter((a) =>
        extra.some((b) => a !== b && overlaps(a, b))
    );

    if (twice.length > 0)
        found.push({ code: 'extraTurnTwice', mechanicIds: idsOf(twice) });

    const active = composition(rules.system);

    const metas: readonly SystemMeta[] = SYSTEM_META;

    for (const meta of metas) {
        if (
            extra.length > 0 &&
            active.modules.includes(meta.module) &&
            meta.provides?.includes('extraTurn')
        )
            found.push({
                code: 'extraTurnTwice',
                mechanicIds: idsOf(extra),
                module: meta.module,
            });
    }

    const off = enabled.filter((m) =>
        flatten(m.ability.effects).some(
            (e) => !isEffectInComposition(e, active, SYSTEM_EFFECT_OWNERSHIP)
        )
    );

    if (off.length > 0)
        found.push({ code: 'effectOff', mechanicIds: idsOf(off) });

    return found;
}
