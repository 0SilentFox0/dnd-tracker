import { READY_MECHANICS } from './catalog';
import { READY_MECHANIC_IDS, type ReadyMechanicId } from './ids';
import { moduleStanding, recordOf } from './standing';

import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import {
    type CustomMechanic,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { takenOver } from '@/lib/utils/rules/scales/ready/takeover';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { getAtPath } from '@/lib/utils/rules/systems/columns/stored-columns';
import { metaOf, type SystemMeta } from '@/lib/utils/rules/systems/meta';

/** The module a ready mechanic replaced and whether the stored rules had it on; `undefined` while the mechanic takes nothing over */
function replacedBy(
    id: ReadyMechanicId,
    stored: unknown
): { module: string; on: boolean } | undefined {
    const { replaces, scale } = READY_MECHANICS[id];

    if (replaces)
        return {
            module: replaces,
            on: recordOf(recordOf(stored).actions)[replaces] !== false,
        };

    const takeover = takenOver().find((t) => t.scale === scale);

    if (!takeover) return undefined;

    const { module, switchedBy } = takeover;

    return {
        module,
        on: !switchedBy || getAtPath(stored, switchedBy.split('.')) !== false,
    };
}

function withCopies(
    section: Ruleset['customMechanics'],
    due: readonly { id: ReadyMechanicId; on: boolean }[],
    rules: Ruleset
): Ruleset['customMechanics'] {
    const list = [...section.list];

    for (const { id, on } of due) {
        const at = list.findIndex((m) => m.ready === id);

        if (at >= 0) {
            if (on) list[at] = { ...list[at], enabled: true };

            continue;
        }

        const built = { ...READY_MECHANICS[id].build(rules), enabled: on };

        list.push(withFreshId(built, new Set(list.map((m) => m.id))));
    }

    return {
        list,
        seeded: [...(section.seeded ?? []), ...due.map((d) => d.id)],
    };
}

/**
 * Turns the module a ready mechanic replaced into the mechanic, once per campaign; `stored` is the raw JSON
 * `rules` was parsed from. Where the preset has the mechanic but the stored list lacks the module, the DM removed it.
 */
export function seedReadyMechanics(
    stored: unknown,
    rules: Ruleset,
    meta: SystemMeta | undefined = metaOf(rules.system.key)
): Ruleset {
    const section = rules.customMechanics;

    const removed: ReadyMechanicId[] = [];

    const due: { id: ReadyMechanicId; on: boolean }[] = [];

    for (const id of READY_MECHANIC_IDS) {
        if (section.seeded?.includes(id)) continue;

        const replaced = replacedBy(id, stored);

        if (!replaced) continue;

        const standing = moduleStanding(stored, rules, meta, {
            module: replaced.module,
            mechanics: [id],
        });

        if (standing === 'listed') due.push({ id, on: replaced.on });
        else if (standing === 'removed') removed.push(id);
    }

    if (due.length === 0 && removed.length === 0) return rules;

    const next = withCopies(section, due, rules);

    return {
        ...rules,
        customMechanics: {
            ...next,
            seeded: [...(next.seeded ?? []), ...removed],
        },
    };
}

/** For a campaign that takes a preset now (created, or its system changed): it has no module list to read */
export function withPresetMechanics(
    rules: Ruleset,
    meta: SystemMeta | undefined = metaOf(rules.system.key)
): Ruleset['customMechanics'] {
    const section = rules.customMechanics;

    const due = (meta?.preset?.mechanics ?? [])
        .filter((id) => !section.seeded?.includes(id))
        .map((id) => ({ id, on: true }));

    return due.length ? withCopies(section, due, rules) : section;
}

const comparable = ({ name, appliesTo, ability }: CustomMechanic) =>
    stableStringify({ name, appliesTo, ability: { ...ability, id: '' } });

/** A ready mechanic the DM changed: "restore the standard one" has something to do */
export function isModified(m: CustomMechanic, rules: Ruleset): boolean {
    return (
        m.ready !== undefined &&
        comparable(m) !== comparable(READY_MECHANICS[m.ready].build(rules))
    );
}
