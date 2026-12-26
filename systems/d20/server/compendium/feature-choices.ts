import { ABILITIES, effectiveEdition, unsupported } from './adapters/shared';
import { renderEntries } from './entries';

import {
    type AdapterContext,
    canonicalKey,
    type Compendium,
    type ImportIssue,
    issue,
    type JsonRecord,
    nestedId,
    normalized,
    type Translator,
} from '@/lib/server/systems/kit/compendium';
import { array, object, str } from '@/lib/utils/common/records/json-read';

export interface FeatureResolutionContext {
    root: Compendium;
    editionFallback: unknown;
    issues: ImportIssue[];
    embedded: Record<string, number>;
    usedOptionals: Set<string>;
    t: Translator;
}

interface FeatureScope {
    context: FeatureResolutionContext;
    ownerPath: string;
    featureContext: AdapterContext;
}

function prerequisiteText(raw: unknown, t: Translator): string {
    return (Array.isArray(raw) ? raw : [raw])
        .map(object)
        .map((alt) => {
            const parts: string[] = [];

            const level = alt.level;

            if (typeof level === 'number')
                parts.push(t('derived.level', { level }));
            else if (level && typeof level === 'object') {
                const l = object(level);

                const who = [
                    str(object(l.class).name),
                    str(object(l.subclass).name),
                ]
                    .filter(Boolean)
                    .join(', ');

                parts.push(
                    [
                        typeof l.level === 'number'
                            ? t('derived.level', { level: l.level })
                            : '',
                        who,
                    ]
                        .filter(Boolean)
                        .join(' ')
                );
            }

            for (const row of array(alt.ability).map(object)) {
                parts.push(
                    Object.entries(row)
                        .map(
                            ([k, v]) =>
                                `${ABILITIES[k] ? t(`derived.ability.${ABILITIES[k]}`) : k} ${String(v)}+`
                        )
                        .join(t('derived.or'))
                );
            }

            for (const o of array(alt.other))
                if (typeof o === 'string' && o) parts.push(o);

            const rest = Object.keys(alt).filter(
                (k) => !['level', 'ability', 'other'].includes(k)
            );

            if (rest.length > 0) parts.push(rest.join(', '));

            return parts.filter(Boolean).join(', ');
        })
        .filter(Boolean)
        .join('; ');
}

export function optionFromRow(
    context: FeatureResolutionContext,
    featureContext: AdapterContext,
    row: JsonRecord
): JsonRecord {
    const name = str(row.name);

    const source = str(row.source);

    context.usedOptionals.add(
        canonicalKey(
            'optionalfeature',
            name,
            source,
            effectiveEdition(row.edition, context.editionFallback)
        )
    );

    return {
        id: nestedId(`${name}|${source}`),
        name,
        description: [
            renderEntries(row.entries).text,
            unsupported(row, ['prerequisite', 'featureType'], featureContext),
            prerequisiteText(row.prerequisite, featureContext.t)
                ? featureContext.t('derived.prerequisite', {
                      text: prerequisiteText(
                          row.prerequisite,
                          featureContext.t
                      ),
                  })
                : '',
        ]
            .filter(Boolean)
            .join('\n'),
        abilities: [],
    };
}

function resolveOptional(
    { context, ownerPath, featureContext }: FeatureScope,
    v: JsonRecord
): JsonRecord | undefined {
    const { root, issues } = context;

    const uid = str(v.optionalfeature);

    const [name, source] = uid.split('|');

    const candidates = array(root.optionalfeature)
        .map(object)
        .filter(
            (r) =>
                normalized(str(r.name)) === normalized(name) &&
                normalized(str(r.source)) === normalized(source ?? '')
        );

    if (candidates.length !== 1) {
        issues.push(issue('OPTIONAL_FEATURE_REF', ownerPath, 'error'));

        return;
    }

    return {
        ...optionFromRow(context, featureContext, candidates[0]),
        id: nestedId(uid),
    };
}

export function collectChoices(
    scope: FeatureScope,
    entries: unknown,
    parts: string[]
): JsonRecord[] {
    const { ownerPath, context } = scope;

    const choices: JsonRecord[] = [];

    const visit = (v: unknown) => {
        if (Array.isArray(v)) {
            v.forEach(visit);

            return;
        }

        const o = object(v);

        if (o.type === 'options') {
            const children = array(o.entries).map(object);

            if (
                children.length &&
                children.every(
                    (child) => child.type === 'refOptionalfeature'
                ) &&
                Number.isInteger(o.count) &&
                Number(o.count) > 0 &&
                Number(o.count) <= children.length
            ) {
                const options = children.flatMap(
                    (child) => resolveOptional(scope, child) ?? []
                );

                if (options.length === children.length)
                    choices.push({
                        id: nestedId(
                            `${ownerPath}:${JSON.stringify(parts)}:${choices.length}`
                        ),
                        label: context.t('derived.choice.optionalFeatures'),
                        kind: 'option',
                        count: o.count,
                        options,
                    });
            } else
                context.issues.push(
                    issue('MANUAL_OPTIONAL_PROGRESSION', ownerPath, 'warning', {
                        variant: 'ambiguous',
                    })
                );

            return;
        }

        if (o.type === 'refOptionalfeature') {
            const option = resolveOptional(scope, o);

            if (option)
                choices.push({
                    id: nestedId(
                        `${ownerPath}:${JSON.stringify(parts)}:${choices.length}:${str(o.optionalfeature)}`
                    ),
                    label: option.name,
                    kind: 'option',
                    count: 1,
                    options: [option],
                });

            return;
        }

        Object.values(o).forEach(visit);
    };

    visit(entries);

    return choices;
}
