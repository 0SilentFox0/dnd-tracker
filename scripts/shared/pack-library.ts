import {
    resolveNestedRefs,
    resolveRefs,
} from '@/lib/server/content/import/import-content/refs';
import {
    indexNames,
    type NameIndex,
} from '@/lib/server/content/import/import-content/shared';
import { IMPORT_SPECS, isImportKind } from '@/lib/utils/content/import';
import {
    classOf,
    isTranslatable,
} from '@/lib/utils/templates/i18n/catalog';
import { mapKeyed } from '@/lib/utils/templates/i18n/keys';
import {
    attackNames,
    translateAt,
    translatedNames,
} from '@/lib/utils/templates/i18n/overlay';
import type {
    PackKind,
    TemplateContentLocale,
} from '@/lib/utils/templates/manifest';
import { readTranslations } from '@/scripts/templates/lib/i18n-store';
import { iconColumnOf, withIcons } from '@/scripts/templates/lib/icons-file';
import { type Pack, type PackRow, readPack } from '@/scripts/templates/lib/pack';
import { withOmittedDefaults } from '@/scripts/templates/lib/row-columns';
import { resolveSchoolRefs } from '@/scripts/templates/systems/d20/prepare';
import type { ImportIssue, ImportKind } from '@/types/content-import';

/** A pack row as the import would store it: its slug is its id, so every reference to it is the slug too. */
export type PackLibraryRow = PackRow & { id: string };

export interface PackLibrary {
    bySlug(kind: PackKind, slug: string): PackLibraryRow;
    /** `name` in the language of the library */
    byName(kind: PackKind, name: string): PackLibraryRow;
    rows(kind: PackKind): readonly PackLibraryRow[];
}

/** The pack the simulators and backfills play with */
export const HEROES_PACK = 'heroes-homm';

type LocalizeRow = (kind: PackKind, row: PackLibraryRow) => PackLibraryRow;

function rowReader(pack: Pack) {
    const refs = new Map<ImportKind, NameIndex>(
        pack.manifest.kinds.filter(isImportKind).map((kind) => [
            kind,
            indexNames(
                (pack.rows[kind] ?? []).map(({ slug, name = '' }) => ({
                    id: slug,
                    name,
                    slug,
                }))
            ),
        ])
    );

    const schools = new Map(
        (pack.rows['spell-groups'] ?? []).map((row) => [
            String(row.name),
            row.slug,
        ])
    );

    return (
        kind: PackKind,
        { origin: _origin, extra, ...columns }: PackRow
    ): PackLibraryRow => {
        const row = {
            ...withOmittedDefaults(kind, columns),
            ...extra,
            id: columns.slug,
        } as PackLibraryRow;

        if (isImportKind(kind)) {
            const { fields } = IMPORT_SPECS[kind];

            const issues: ImportIssue[] = [];

            resolveRefs(row, fields, refs, issues, 'create');
            resolveNestedRefs(row, fields, refs, issues);

            if (issues.length > 0)
                throw new Error(
                    `${pack.manifest.key}: ${kind} "${row.slug}" refers to missing rows: ${issues.map((i) => `${i.field} "${i.params?.value}"`).join(', ')}`
                );
        }

        return resolveSchoolRefs(row, schools);
    };
}

/** Texts and the names the engine matches as strings (races, attacks); spell lists keep the English class names. */
function rowLocalizer(pack: Pack, locale: TemplateContentLocale): LocalizeRow {
    const tr = readTranslations(pack.manifest.key, locale);

    const races = translatedNames(pack.rows.races ?? [], 'races', tr, 'races');

    return (kind, row) => {
        const attacks = attackNames(row, kind, tr);

        return mapKeyed(row, ({ fieldPath, key, parent, path, text }) => {
            if (key === 'attack' && parent === 'perform')
                return attacks.get(text.toLowerCase()) ?? text;

            if (
                (key === 'races' && parent === 'condition') ||
                (key === 'group' && parent === 'effects')
            )
                return races.get(text) ?? text;

            return classOf(key, parent, path) !== null && isTranslatable(text)
                ? translateAt(tr, `${kind}/${row.slug}/${fieldPath}`, text)
                : text;
        }) as PackLibraryRow;
    };
}

function buildLibrary(key: string, locale: TemplateContentLocale): PackLibrary {
    const pack = readPack(key);

    if (!pack.manifest.locales.includes(locale))
        throw new Error(`Pack "${key}" has no locale "${locale}"`);

    const read = rowReader(pack);

    const localize: LocalizeRow =
        locale === 'en' ? (_kind, row) => row : rowLocalizer(pack, locale);

    const tables = new Map(
        pack.manifest.kinds.map((kind) => {
            const rows = withIcons(
                (pack.rows[kind] ?? []).map((row) => read(kind, row)),
                pack.icons[kind],
                iconColumnOf(kind)
            ).map((row) => localize(kind, row));

            return [
                kind,
                {
                    rows,
                    bySlug: new Map(rows.map((row) => [row.slug, row])),
                    byName: new Map(rows.map((row) => [row.name, row])),
                },
            ];
        })
    );

    const found = (
        row: PackLibraryRow | undefined,
        kind: PackKind,
        ref: string
    ) => {
        if (!row) throw new Error(`Pack "${key}" has no ${kind} "${ref}"`);

        return row;
    };

    return {
        bySlug: (kind, slug) =>
            found(tables.get(kind)?.bySlug.get(slug), kind, slug),
        byName: (kind, name) =>
            found(tables.get(kind)?.byName.get(name), kind, name),
        rows: (kind) => tables.get(kind)?.rows ?? [],
    };
}

const cache = new Map<string, PackLibrary>();

/** Rows of a template pack without a database; read once per process. */
export function packLibrary(
    key: string,
    locale: TemplateContentLocale = 'en'
): PackLibrary {
    const id = `${key}/${locale}`;

    const library = cache.get(id) ?? buildLibrary(key, locale);

    cache.set(id, library);

    return library;
}
