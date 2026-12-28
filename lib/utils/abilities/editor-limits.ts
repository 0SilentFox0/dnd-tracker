import type { Ability, Limits } from '@/lib/utils/abilities/schema';
import { patchDefined } from '@/lib/utils/common/records/patch-defined';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

type StackKey =
    | 'stackable'
    | 'maxStacks'
    | 'maxTargets'
    | 'targetSide'
    | 'actionAmount';

/** Writes one top-level field; a cleared value (`undefined`, `false`) leaves the ability */
export function setStackField(
    ability: Ability,
    name: StackKey,
    v: unknown
): Ability {
    const next = patchDefined(
        ability,
        { [name]: v } as Partial<Ability>,
        (x) => x === undefined || x === false
    );

    if (name === 'stackable' && v !== true) delete next.maxStacks;

    return next;
}

/** Writes one limit; a module flag and the limits it replaces (`clears`) push each other out */
export function setLimit(
    ability: Ability,
    name: keyof Limits,
    v: unknown
): Ability {
    const next: Limits = patchDefined(ability.limits ?? {}, {
        [name]: v,
    } as Partial<Limits>);

    if (name === 'perTurn' && v === undefined) delete next.untilOwnTurn;

    if (v) {
        const flags = moduleVocab('abilityLimitFlags');

        const stored: Record<string, unknown> = next;

        for (const flag of flags) {
            if (name === flag.id) flag.clears?.forEach((k) => delete stored[k]);
            else if (flag.clears?.includes(name)) delete stored[flag.id];
        }
    }

    const { limits: _l, ...rest } = ability;

    return Object.keys(next).length ? { ...rest, limits: next } : rest;
}

export interface RestLimitPatch {
    rest?: string;
    uses?: NonNullable<Limits['perRest']>['uses'];
}

/** Patches the per-rest limit: the missing half gets its default, clearing either half removes the limit */
export function setRestLimit(ability: Ability, patch: RestLimitPatch): Ability {
    const current = ability.limits?.perRest;

    const rest = 'rest' in patch ? patch.rest : (current?.rest ?? 'long');

    const uses = 'uses' in patch ? patch.uses : (current?.uses ?? 1);

    const clearing =
        'rest' in patch
            ? !patch.rest
            : 'uses' in patch && patch.uses === undefined;

    return setLimit(ability, 'perRest', clearing ? undefined : { rest, uses });
}
