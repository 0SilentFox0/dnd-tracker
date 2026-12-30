import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import {
    type CustomMechanic,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { freeScaleId } from '@/lib/utils/rules/scales/free-id';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { withStoredConditions } from '@/lib/utils/rules/stored-conditions';

/** The DM's own entries stay switched off; ready ones come back as `standard` has them */
function restored<T extends { id: string; ready?: string; enabled: boolean }>(
    current: readonly T[],
    standard: readonly T[],
    build: (entry: T, id: string | undefined, taken: ReadonlySet<string>) => T
): T[] {
    const taken = new Set(current.map((e) => e.id));

    const list: T[] = [];

    const used = new Set<T>();

    for (const entry of current) {
        if (!entry.ready) {
            list.push({ ...entry, enabled: false });
            continue;
        }

        const match = standard.find((s) => s.ready === entry.ready);

        if (!match) continue;

        used.add(match);
        list.push(build(match, entry.id, taken));
    }

    for (const entry of standard) {
        if (used.has(entry) || !entry.ready) continue;

        const added = build(entry, undefined, taken);

        taken.add(added.id);
        list.push(added);
    }

    return list;
}

const union = <T>(a: T[] | undefined, b: T[] | undefined) =>
    a || b ? [...new Set([...(a ?? []), ...(b ?? [])])] : undefined;

function withStandardEntries(
    rules: Ruleset,
    standard: Ruleset
): Pick<Ruleset, 'scales' | 'customMechanics'> {
    const scaleSeeded = union(rules.scales.seeded, standard.scales.seeded);

    const scales: Ruleset['scales'] = {
        ...standard.scales,
        list: restored<Scale>(
            rules.scales.list,
            standard.scales.list,
            (entry, id, taken) => ({
                ...entry,
                id: id ?? freeScaleId(entry.id, taken),
            })
        ),
        ...(scaleSeeded && { seeded: scaleSeeded }),
    };

    const seeded = union(
        rules.customMechanics.seeded,
        standard.customMechanics.seeded
    );

    const customMechanics: Ruleset['customMechanics'] = {
        ...standard.customMechanics,
        list: restored<CustomMechanic>(
            rules.customMechanics.list,
            standard.customMechanics.list,
            (entry, id, taken) => {
                if (!entry.ready) return entry;

                // built again so that it reads the scale under the id the campaign has
                const built = {
                    ...READY_MECHANICS[entry.ready].build({
                        ...standard,
                        scales,
                    }),
                    enabled: entry.enabled,
                };

                if (!id) return withFreshId(built, taken);

                return id === built.id
                    ? built
                    : { ...built, id, ability: { ...built.ability, id } };
            }
        ),
        ...(seeded && { seeded }),
    };

    return { scales, customMechanics };
}

/** The rules of the system's template; the system, game tables, attack names and the DM's conditions stay */
export function applyStandard(rules: Ruleset): {
    rules: Ruleset;
    changed: (keyof Ruleset)[];
} {
    const standard = parseRules(initialRules(rules.system));

    const next: Ruleset = {
        ...standard,
        ...withStandardEntries(rules, standard),
        system: rules.system,
        // `initialRules` has none, so the template's crit tables would be emptied
        tables: rules.tables,
        defaultAttacks: rules.defaultAttacks,
        conditions: withStoredConditions(standard.conditions, rules),
    };

    return {
        rules: next,
        changed: (Object.keys(next) as (keyof Ruleset)[]).filter(
            (s) => !jsonEqual(rules[s], next[s])
        ),
    };
}
