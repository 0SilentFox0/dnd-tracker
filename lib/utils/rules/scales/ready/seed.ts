import { READY_SCALES } from './catalog';
import { buildReadyScale, readyBound } from './section';
import { takenOver } from './takeover';

import { moduleStanding } from '@/lib/utils/rules/mechanics/ready/standing';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { getAtPath } from '@/lib/utils/rules/systems/columns/stored-columns';
import { metaOf, type SystemMeta } from '@/lib/utils/rules/systems/meta';

/**
 * Turns the module a ready scale replaced into the scale, once per campaign; `stored` is the raw JSON `rules`
 * was parsed from. Its mechanics are seeded by `seedReadyMechanics`, after this.
 */
export function seedReadyScales(
    stored: unknown,
    rules: Ruleset,
    meta: SystemMeta | undefined = metaOf(rules.system.key)
): Ruleset {
    let { scales } = rules;

    for (const { scale: id, module, switchedBy } of takenOver()) {
        if (scales.seeded?.includes(id)) continue;

        const standing = moduleStanding(stored, rules, meta, {
            module,
            mechanics: READY_SCALES[id].mechanics,
        });

        if (!standing) continue;

        let { list } = scales;

        if (standing === 'listed' && !list.some((s) => s.ready === id)) {
            const on = switchedBy
                ? getAtPath(stored, switchedBy.split('.')) !== false
                : true;

            const scale = buildReadyScale(
                id,
                readyBound(id, stored, rules),
                list
            );

            list = [...list, { ...scale, enabled: on }];
        }

        scales = { list, seeded: [...(scales.seeded ?? []), id] };
    }

    return scales === rules.scales ? rules : { ...rules, scales };
}

/** For a campaign that takes a preset now: it has no module list to read */
export function withPresetScales(
    rules: Ruleset,
    meta: SystemMeta | undefined = metaOf(rules.system.key)
): Ruleset['scales'] {
    return seedReadyScales(
        {},
        { ...rules, system: { key: rules.system.key } },
        meta
    ).scales;
}
