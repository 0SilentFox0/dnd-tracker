import { CONTENT_KINDS, type ContentKind } from '@/lib/constants/content/kinds';
import { systemTemplateHooks } from '@/lib/server/systems/registry';
import {
    type Bundle,
    type BundleTable,
    tableKey,
} from '@/lib/server/templates/bundle';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { classOf, isTranslatable } from '@/lib/utils/templates/i18n/catalog';
import {
    mapKeyed,
    PACK_LIST_KIND,
    safeSlug,
    type TranslationsV2,
} from '@/lib/utils/templates/i18n/keys';
import {
    attackNames,
    nameNormalizerOf,
    translateAt,
    translatedNames,
} from '@/lib/utils/templates/i18n/overlay';
import {
    localizeProfile,
    type ProfileKind,
    type ProfileText,
} from '@/lib/utils/templates/i18n/profile';

const KIND_OF = Object.fromEntries(
    CONTENT_KINDS.map((kind) => [tableKey(kind), kind])
) as Record<string, ContentKind>;

type Table = BundleTable;

const TABLES = Object.keys(KIND_OF) as Table[];

const translatable = (
    key: string,
    parent: string,
    path: readonly string[],
    text: string
) => classOf(key, parent, path) !== null && isTranslatable(text);

/** Open only the recognized artifact record; never parse it through a stripping schema. */
function localizeModifier(
    record: unknown,
    tr: TranslationsV2,
    bases: Map<string, string>,
    slug: string
): unknown {
    if (!isRecord(record) || typeof record.value !== 'string') return record;

    if (record.type === 'properties') {
        const value = translateAt(
            tr,
            `artifacts/${slug}/weapon.properties`,
            record.value
        );

        return value === record.value ? record : { ...record, value };
    }

    if (record.type !== 'itemStats') return record;

    let parsed: unknown;

    try {
        parsed = JSON.parse(record.value);
    } catch {
        return record;
    }

    if (!isRecord(parsed)) return record;

    const localized = mapKeyed(
        parsed,
        ({ fieldPath, key, parent, path, text }) => {
            const field = path.join('.');

            if (field === 'property.appliesTo.bases')
                return bases.get(text.trim().toLowerCase()) ?? text;

            if (
                (field === 'property.nameTemplate' ||
                    field === 'parameter.options.label') &&
                translatable(key, parent, path, text)
            )
                return translateAt(tr, `artifacts/${slug}/${fieldPath}`, text);

            return text;
        },
        'item'
    );

    return jsonEqual(localized, parsed)
        ? record
        : { ...record, value: JSON.stringify(localized) };
}

export function localizeRules(rules: unknown, tr: TranslationsV2): unknown {
    if (!isRecord(rules) || !isRecord(rules.tables)) return rules;

    const tables = mapKeyed(
        rules.tables,
        ({ fieldPath, key, parent, path, text }) =>
            translatable(key, parent, path, text)
                ? translateAt(tr, `rules/_/${fieldPath}`, text)
                : text
    );

    return jsonEqual(tables, rules.tables) ? rules : { ...rules, tables };
}

type ProfileRow = ProfileText & Record<string, unknown>;

const PROFILE_BUNDLES = [
    ['unitProfiles', 'units', 'unitId'],
    ['spellProfiles', 'spells', 'spellId'],
] as const satisfies readonly (readonly [ProfileKind, string, string])[];

const slugOf = (row: Record<string, unknown>): string | null =>
    typeof row.slug === 'string' && row.slug ? row.slug : null;

/** True when any content row of the bundle has no slug, so a slug-keyed dictionary cannot reach it. */
export const hasUnsluggedRows = (bundle: Bundle): boolean =>
    TABLES.some((table) => bundle[table].some((row) => !slugOf(row)));

/** Localize canonical template DB rows (SRD, Grim, Heroes); source/language policy belongs to the caller. A row without a slug stays English. */
export function localizeTemplateBundle(
    bundle: Bundle,
    translations: TranslationsV2
): Bundle {
    if (!Object.keys(translations).length) return bundle;

    const maps = Object.fromEntries(
        TABLES.map((table) => [
            table,
            translatedNames(
                bundle[table],
                KIND_OF[table],
                translations,
                table,
                nameNormalizerOf(table)
            ),
        ])
    ) as Record<Table, Map<string, string>>;

    // Templates without classes list spells under free-form list names.
    if (bundle.classes.length === 0) {
        const lists = [
            ...new Set(
                bundle.spells.flatMap((spell) =>
                    Array.isArray(spell.lists) ? spell.lists : []
                )
            ),
        ]
            .filter((name): name is string => typeof name === 'string')
            .map((name) => ({ name, slug: safeSlug(name) }));

        maps.classes = translatedNames(
            lists,
            PACK_LIST_KIND,
            translations,
            'spell lists'
        );
    }

    const attacks = bundle.units.map((row) =>
        attackNames(row, 'units', translations)
    );

    const out = { ...bundle };

    for (const table of TABLES) {
        out[table] = bundle[table].map((row, index) => {
            const slug = slugOf(row);

            if (!slug) return row;

            const kind = KIND_OF[table];

            // Modifiers are opaque outside the two explicitly recognized record types.
            const { modifiers, ...fields } = row;

            const textFields = table === 'artifacts' ? fields : row;

            const localized = mapKeyed(
                textFields,
                ({ fieldPath, key, parent, path, text }) => {
                    if (
                        table === 'units' &&
                        key === 'attack' &&
                        parent === 'perform'
                    )
                        return attacks[index].get(text.toLowerCase()) ?? text;

                    if (
                        (table === 'classes' &&
                            path.join('.') === 'spellList') ||
                        (key === 'lists' &&
                            ((table === 'spells' && path.length === 1) ||
                                (parent === 'spells' &&
                                    path.includes('choices'))))
                    )
                        return maps.classes.get(text) ?? text;

                    if (key === 'spellLists' && parent === 'effects')
                        return maps.classes.get(text) ?? text;

                    if (key === 'races' && parent === 'condition')
                        return maps.races.get(text) ?? text;

                    if (key === 'group' && parent === 'effects')
                        return maps.races.get(text) ?? text;

                    // DB spellId/groupId/originFeatId/school are identifiers, never seed names.
                    return translatable(key, parent, path, text)
                        ? translateAt(
                              translations,
                              `${kind}/${slug}/${fieldPath}`,
                              text
                          )
                        : text;
                }
            ) as typeof row;

            if (table === 'artifacts' && 'modifiers' in row)
                localized.modifiers = Array.isArray(modifiers)
                    ? modifiers.map((record) =>
                          localizeModifier(
                              record,
                              translations,
                              maps.artifacts,
                              slug
                          )
                      )
                    : modifiers;

            return localized;
        });
    }

    for (const [table, localize] of Object.entries(
        systemTemplateHooks('localize')
    )) {
        const rows = (bundle as Record<string, unknown>)[table];

        if (Array.isArray(rows))
            (out as Record<string, unknown>)[table] = rows.map((row) =>
                localize(row, maps)
            );
    }

    for (const [kind, table, idField] of PROFILE_BUNDLES) {
        const profiles = (bundle as Record<string, unknown>)[kind] as
            | ProfileRow[]
            | undefined;

        if (!profiles?.length) continue;

        const slugById = new Map(
            bundle[table].map((row) => [String(row.id), slugOf(row)])
        );

        (out as Record<string, unknown>)[kind] = profiles.map((profile) => {
            const slug = slugById.get(String(profile[idField]));

            return slug
                ? localizeProfile(slug, profile, translations, kind)
                : profile;
        });
    }

    return { ...out, rules: localizeRules(bundle.rules, translations) };
}
