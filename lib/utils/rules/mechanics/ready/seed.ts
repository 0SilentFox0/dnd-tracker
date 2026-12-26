import { READY_MECHANICS } from './catalog';
import { READY_MECHANIC_IDS, type ReadyMechanicId } from './ids';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import { type CustomMechanic, withFreshId } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { metaOf, type SystemMeta } from '@/lib/utils/rules/systems/meta';

const recordOf = (value: unknown): Record<string, unknown> =>
    isRecord(value) ? value : {};

/** Whether the preset or the stored module list turns the mechanic on */
function turnsOn(
    id: ReadyMechanicId,
    stored: unknown,
    meta: SystemMeta | undefined
): boolean {
    const { replaces } = READY_MECHANICS[id];

    const modules = recordOf(recordOf(stored).system).modules;

    const preset = meta?.preset;

    if (Array.isArray(modules)) {
        if (modules.includes(replaces)) return true;

        // the preset still has the module, so the DM removed it
        if (preset?.modules.includes(replaces)) return false;
    }

    return preset?.mechanics?.includes(id) ?? false;
}

/** Adds the ready mechanics a campaign has not had yet; `stored` is the raw JSON `rules` was parsed from */
export function seedReadyMechanics(
    stored: unknown,
    rules: Ruleset,
    meta: SystemMeta | undefined = metaOf(rules.system.key)
): Ruleset {
    const { list, seeded = [] } = rules.customMechanics;

    const due = READY_MECHANIC_IDS.filter(
        (id) => !seeded.includes(id) && turnsOn(id, stored, meta)
    );

    if (due.length === 0) return rules;

    const actions = recordOf(recordOf(stored).actions);

    const next = [...list];

    for (const id of due) {
        if (next.some((m) => m.ready === id)) continue;

        const { build, replaces } = READY_MECHANICS[id];

        next.push(
            withFreshId(
                { ...build(rules), enabled: actions[replaces] !== false },
                new Set(next.map((m) => m.id))
            )
        );
    }

    return {
        ...rules,
        customMechanics: { list: next, seeded: [...seeded, ...due] },
    };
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
