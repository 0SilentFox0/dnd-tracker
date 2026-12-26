import { DEFAULT_SCALE_BOUND, READY_SCALES } from './catalog';
import { READY_SCALE_IDS, type ReadyScaleId } from './ids';
import { takeoverOf } from './takeover';

import { clamp } from '@/lib/utils/common/clamp';
import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { getAtPath } from '@/lib/utils/rules/systems/columns/stored-columns';

/** The bound the replaced module had in the first of `sources` that says */
export function readyBound(id: ReadyScaleId, ...sources: unknown[]): number {
    const path = takeoverOf(id)?.bound;

    const found = path
        ? sources
              .map((s) => getAtPath(s, path))
              .find((v): v is number => Number.isInteger(v))
        : undefined;

    return clamp(found ?? DEFAULT_SCALE_BOUND, 1, 10);
}

/** A copy of the standard scale under an id nothing else uses */
export function buildReadyScale(
    id: ReadyScaleId,
    bound: number,
    list: readonly Scale[]
): Scale {
    const scale = READY_SCALES[id].build(bound);

    const taken = new Set(list.map((s) => s.id));

    let free = scale.id;

    for (let n = 2; taken.has(free); n++) free = `${scale.id}_${n}`;

    return { ...scale, id: free };
}

const standardFor = (id: ReadyScaleId, rules: Ruleset) =>
    buildReadyScale(id, readyBound(id, rules), []);

/** Ready scales the campaign may add; none while the module it would double is in the composition */
export function offeredReadyScales(
    rules: Ruleset
): (Scale & { ready: ReadyScaleId })[] {
    const { modules } = composition(rules.system);

    return READY_SCALE_IDS.flatMap((id) => {
        const replaced = takeoverOf(id)?.module;

        const stored = rules.scales.list.some((s) => s.ready === id);

        if (stored || (replaced && modules.includes(replaced))) return [];

        const scale = buildReadyScale(
            id,
            readyBound(id, rules),
            rules.scales.list
        );

        return [{ ...scale, ready: id }];
    });
}

const withMark = <T extends string>(seeded: T[] | undefined, ids: T[]) => [
    ...new Set([...(seeded ?? []), ...ids]),
];

/** Adds the scale together with its mechanics, both on */
export function addReadyScale(
    rules: Ruleset,
    id: ReadyScaleId
): Pick<Ruleset, 'scales' | 'customMechanics'> {
    const scale = offeredReadyScales(rules).find((s) => s.ready === id);

    const { scales, customMechanics } = rules;

    if (!scale) return { scales, customMechanics };

    const next = {
        list: [...scales.list, scale],
        seeded: withMark(scales.seeded, [id]),
    };

    const { mechanics } = READY_SCALES[id];

    const list = [...customMechanics.list];

    for (const mechanic of mechanics) {
        if (list.some((m) => m.ready === mechanic)) continue;

        const built = READY_MECHANICS[mechanic].build({
            ...rules,
            scales: next,
        });

        let free = built.id;

        for (let n = 2; list.some((m) => m.id === free); n++)
            free = `${built.id}-${n}`;

        list.push({
            ...built,
            id: free,
            ability: { ...built.ability, id: free },
        });
    }

    return {
        scales: next,
        customMechanics: {
            list,
            seeded: withMark(customMechanics.seeded, [...mechanics]),
        },
    };
}

const comparable = ({ id: _id, enabled: _enabled, ...rest }: Scale) =>
    stableStringify(rest);

/** A ready scale the DM changed: "restore the standard one" has something to do */
export const isScaleModified = (scale: Scale, rules: Ruleset): boolean =>
    scale.ready !== undefined &&
    comparable(scale) !== comparable(standardFor(scale.ready, rules));

/** The standard scale in place of the changed one; its mechanics are left as they are */
export function restoreScale(current: Scale, rules: Ruleset): Scale {
    if (!current.ready) return current;

    const { id, enabled } = current;

    return { ...standardFor(current.ready, rules), id, enabled };
}
