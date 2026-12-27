import type { PackRef, RulesPack } from './pack';
import {
    conditionRefsOf,
    dropForeignIcons,
    namesForeignRow,
    scaleRefsOf,
} from './refs';

import { collectKeysAndStrings, remapIds } from '@/lib/utils/content/remap-ids';
import {
    customConditionsOf,
    storedCustomConditions,
} from '@/lib/utils/rules/custom-conditions';
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { type Scale, scaleLabel } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { EntryProblem } from '@/types/rules-share';
import type { LogLine } from '@/types/text';

export interface PackPick {
    mechanics: string[];
    scales: string[];
}

export type ContentNames = ReadonlyMap<
    string,
    { kind: PackRef['kind']; name: string }
>;

export interface BuiltPack {
    pack: RulesPack;
    skipped: { name: string; problem: EntryProblem }[];
    hidden: string[];
    iconsDropped: string[];
}

type Label = (x: LogLine) => string;

type Condition = NonNullable<Ruleset['conditions']['custom']>[number];

function sealer(names: ContentNames) {
    const ids = new Map(
        [...names.keys()].map((id, i) => [id, `ref:${i}` as const])
    );

    const used = new Set<string>();

    const skipped: BuiltPack['skipped'] = [];

    const iconsDropped: string[] = [];

    /** The entry as it leaves the campaign; `undefined` when it still names a row of it */
    const seal = <T>(entry: T, name: string): T | undefined => {
        const icons = dropForeignIcons(entry);

        const value = remapIds(icons.value, ids);

        if (namesForeignRow(value)) {
            skipped.push({ name, problem: { code: 'foreignId' } });

            return undefined;
        }

        if (icons.dropped) iconsDropped.push(name);

        for (const s of collectKeysAndStrings(value)) used.add(s);

        return value;
    };

    const refs = (): PackRef[] =>
        [...names].flatMap(([id, ref]) => {
            const key = ids.get(id) as PackRef['id'];

            return used.has(key) ? [{ id: key, ...ref }] : [];
        });

    return { seal, refs, skipped, iconsDropped };
}

/** The scales and conditions the roots name, directly or through each other */
function dependencies(
    rules: Ruleset,
    roots: readonly unknown[],
    picked: readonly string[]
) {
    const scales = new Set(picked);

    const conditions = new Set<string>();

    const queue: unknown[] = [...roots];

    const addScale = (id: string) => {
        const scale = rules.scales.list.find((s) => s.id === id);

        if (scale) queue.push(scale.thresholds);

        scales.add(id);
    };

    picked.forEach(addScale);

    while (queue.length > 0) {
        const node = queue.pop();

        scaleRefsOf(node)
            .filter((id) => !scales.has(id))
            .forEach(addScale);

        for (const key of conditionRefsOf(node)) {
            if (conditions.has(key)) continue;

            conditions.add(key);
            queue.push(
                customConditionsOf(rules).find((c) => c.key === key)
                    ?.abilityEffects
            );
        }
    }

    return { scales, conditions };
}

/** Named conditions the file cannot carry: the base has none, or no such one is stored */
function unlisted(
    rules: Ruleset,
    needed: ReadonlySet<string>
): BuiltPack['skipped'] {
    const listed = new Set(customConditionsOf(rules).map((c) => c.key));

    const code = ruleSystemOf(rules).conditionSet.custom
        ? 'refMissing'
        : 'conditionOutside';

    return [...needed]
        .filter((key) => !listed.has(key))
        .map((key) => {
            const name =
                storedCustomConditions(rules).find((c) => c.key === key)?.name ??
                key.slice('custom:'.length);

            return { name, problem: { code, names: [name] } };
        });
}

export function buildPack(
    rules: Ruleset,
    pick: PackPick,
    names: ContentNames,
    label: Label
): BuiltPack {
    const { seal, refs, skipped, iconsDropped } = sealer(names);

    const mechanics = rules.customMechanics.list
        .filter((m) => pick.mechanics.includes(m.id))
        .flatMap((m) => {
            const name = label(mechanicLabel(m)).slice(0, 60);

            // an unnamed ready entry stays unnamed: each reader translates it
            const stored = m.ready && !m.name ? '' : name;

            return seal({ ...m, name: stored }, name) ?? [];
        });

    const needed = dependencies(
        rules,
        mechanics.map((m) => m.ability),
        pick.scales
    );

    const hidden: string[] = [];

    const scales = rules.scales.list
        .filter((s) => needed.scales.has(s.id))
        .flatMap((s): Scale[] => {
            const name = label(scaleLabel(s)).slice(0, 40);

            const stored = s.ready && !s.name ? '' : name;

            const sealed = seal({ ...s, name: stored }, name);

            if (!sealed) return [];

            if (s.visibleTo === 'dm') hidden.push(name);

            return [sealed];
        });

    const conditions = customConditionsOf(rules)
        .filter((c) => needed.conditions.has(c.key))
        .flatMap((c): Condition[] => {
            const sealed = seal(c, c.name);

            return sealed ? [sealed] : [];
        });

    skipped.push(...unlisted(rules, needed.conditions));

    const list = refs();

    return {
        pack: {
            format: 'critnest.rules',
            v: 1,
            system: {
                key: rules.system.key,
                modules: rules.system.modules ?? [],
            },
            ...(list.length > 0 && { refs: list }),
            mechanics,
            scales,
            conditions,
        },
        skipped,
        hidden,
        iconsDropped,
    };
}
