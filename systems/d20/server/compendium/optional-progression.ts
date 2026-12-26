import { effectiveEdition } from './adapters/shared';
import {
    type FeatureResolutionContext,
    optionFromRow,
} from './feature-choices';

import {
    type AdapterContext,
    type Edition,
    issue,
    type JsonRecord,
    nestedId,
    normalized,
} from '@/lib/server/systems/kit/compendium';
import { array, object, str } from '@/lib/utils/common/records/json-read';
import { CHOICE_LIMITS } from '@/systems/d20/constants/choices';

export interface OptionalOwner {
    kind: 'class' | 'subclass';
    names: string[];
}

const levelRefs = (prerequisite: unknown) =>
    (Array.isArray(prerequisite) ? prerequisite : [prerequisite])
        .map((p) => object(object(p).level))
        .filter((l) => l.class !== undefined || l.subclass !== undefined);

// A prerequisite naming another class/subclass means the option belongs to that owner.
function belongsTo(prerequisite: unknown, owner: OptionalOwner): boolean {
    const named = (r: unknown) => normalized(str(object(r).name));

    return levelRefs(prerequisite).every((l) => {
        if (owner.kind === 'subclass')
            return (
                l.subclass === undefined ||
                owner.names.some((n) => normalized(n) === named(l.subclass))
            );

        return (
            l.class === undefined ||
            named(l.class) === normalized(owner.names[0] ?? '')
        );
    });
}

const progressionLevels = (progression: unknown): Array<[number, number]> =>
    (Array.isArray(progression)
        ? progression.map((c, i): [number, number] => [i + 1, Number(c)])
        : Object.entries(object(progression)).map(
              ([level, c]): [number, number] => [Number(level), Number(c)]
          )
    )
        .filter(
            ([level, count]) =>
                Number.isInteger(level) &&
                level >= 1 &&
                level <= 20 &&
                Number.isInteger(count) &&
                count > 0
        )
        .sort((a, b) => a[0] - b[0]);

// 5etools `optionalfeatureProgression`: the owner picks N options of the matching `featureType`s by level; each increase becomes one choice feature.
export function resolveOptionalProgression(
    raw: unknown,
    ownerPath: string,
    context: FeatureResolutionContext,
    owner: OptionalOwner,
    ownerEdition?: Edition
): JsonRecord[] {
    const edition = effectiveEdition(ownerEdition, context.editionFallback);

    const featureContext: AdapterContext = {
        root: context.root,
        inputKind: 'optionalfeature',
        path: ownerPath,
        source: '',
        edition,
        key: ownerPath,
        issues: context.issues,
        t: context.t,
    };

    const out: JsonRecord[] = [];

    for (const [p, entry] of array(raw).map(object).entries()) {
        const at = `${ownerPath}.optionalfeatureProgression[${p}]`;

        const types = new Set(array(entry.featureType).map(str));

        const label =
            str(entry.name) || context.t('derived.choice.optionalFeatures');

        const rows = array(context.root.optionalfeature)
            .map(object)
            .filter(
                (r) =>
                    array(r.featureType).some((t) => types.has(str(t))) &&
                    belongsTo(r.prerequisite, owner) &&
                    (edition === 'unknown' ||
                        effectiveEdition(r.edition, context.editionFallback) ===
                            edition)
            );

        const levels = progressionLevels(entry.progression);

        if (
            rows.length === 0 ||
            levels.length === 0 ||
            rows.length > CHOICE_LIMITS.options
        ) {
            context.issues.push(
                issue('MANUAL_OPTIONAL_PROGRESSION', at, 'warning')
            );

            continue;
        }

        context.issues.push(issue('MANUAL_OPTIONAL_FEATURE', at, 'warning'));

        const options = rows.map((r) =>
            optionFromRow(context, featureContext, r)
        );

        let previous = 0;

        for (const [level, total] of levels) {
            const count = Math.min(total - previous, options.length);

            previous = Math.max(previous, total);

            if (count > 0)
                out.push({
                    level,
                    description: label,
                    abilities: [],
                    choices: [
                        {
                            id: nestedId(
                                `${ownerPath}:progression:${p}:${level}`
                            ),
                            label,
                            kind: 'option',
                            count,
                            options,
                        },
                    ],
                });
        }
    }

    return out;
}
