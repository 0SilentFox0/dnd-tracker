import { READY_MECHANICS } from './catalog';
import { READY_MECHANIC_IDS } from './ids';
import { isModified } from './seed';

import {
    type CustomMechanic,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { moduleMetaOf, moduleToggles } from '@/lib/utils/rules/systems/catalog';

export interface ReadyEntry {
    /** The stored copy, or the catalog one switched off */
    mechanic: CustomMechanic;
    added: boolean;
    modified: boolean;
}

const idsOf = (list: readonly CustomMechanic[]) =>
    new Set(list.map((m) => m.id));

/** A base can use a ready mechanic when it can take the module the mechanic replaces */
const fitsBase = (module: string, rules: Ruleset) =>
    !moduleMetaOf(module) ||
    moduleToggles(rules.system).some((t) => t.id === module);

export function readyEntries(rules: Ruleset): ReadyEntry[] {
    const { list } = rules.customMechanics;

    return READY_MECHANIC_IDS.flatMap((id): ReadyEntry[] => {
        const stored = list.find((m) => m.ready === id);

        if (stored)
            return [
                {
                    mechanic: stored,
                    added: true,
                    modified: isModified(stored, rules),
                },
            ];

        const { build, replaces } = READY_MECHANICS[id];

        if (!fitsBase(replaces, rules)) return [];

        const unused = withFreshId(
            { ...build(rules), enabled: false },
            idsOf(list)
        );

        return [{ mechanic: unused, added: false, modified: false }];
    });
}

/** Stores a changed mechanic; a ready one that is on counts as given to the campaign */
export function upsertMechanic(
    section: Ruleset['customMechanics'],
    next: CustomMechanic
): Ruleset['customMechanics'] {
    const known = section.list.some((m) => m.id === next.id);

    const list = known
        ? section.list.map((m) => (m.id === next.id ? next : m))
        : [...section.list, next];

    const { ready, enabled } = next;

    const marks = ready && enabled && !section.seeded?.includes(ready);

    return {
        ...section,
        list,
        ...(marks && { seeded: [...(section.seeded ?? []), ready] }),
    };
}

export function restoreReady(
    current: CustomMechanic,
    rules: Ruleset
): CustomMechanic {
    if (!current.ready) return current;

    const standard = READY_MECHANICS[current.ready].build(rules);

    const { id, enabled } = current;

    const ability =
        id === standard.id ? standard.ability : { ...standard.ability, id };

    return { ...standard, id, enabled, ability };
}

export function toOwnCopy(
    source: CustomMechanic,
    name: string,
    list: readonly CustomMechanic[]
): CustomMechanic {
    const { ready: _ready, ...rest } = source;

    return withFreshId(
        { ...rest, name, ability: { ...rest.ability, name } },
        new Set([...idsOf(list), source.id])
    );
}
