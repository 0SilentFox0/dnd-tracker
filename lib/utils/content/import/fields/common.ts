import { ABILITY_KEYS, CORE_ABILITY_SCORES } from '@/lib/constants/abilities';
import {
    ABILITY_IMPORT_LABELS,
    ENUM_LABELS,
    FIELD_ALIASES,
    LEGACY_ABILITY_SHORT,
    NUMBER_WORDS,
} from '@/lib/constants/import-aliases';
import type {
    ImportExamples,
    ImportField,
    ImportSpec,
} from '@/types/content/import';

export type FieldDef = Omit<ImportField, 'aliases' | 'labelKey'>;

/** The words of a CSV import a system states for its own kind */
export interface ImportWords {
    fieldAliases: Readonly<Record<string, readonly string[]>>;
    neutralExamples: ImportExamples;
    ukExamples: ImportExamples;
    enExamples: ImportExamples;
    enumLabels?: Readonly<
        Record<string, Readonly<Record<string, readonly string[]>>>
    >;
}

export type SpecDef = Omit<ImportSpec, 'fields' | 'examples'> & {
    fields: readonly FieldDef[];
    words?: ImportWords;
};

export const ABILITY_ENUM = {
    enumValues: ABILITY_KEYS,
    enumLabels: Object.fromEntries(
        CORE_ABILITY_SCORES.map((a) => [
            a.key,
            [
                ...(ABILITY_IMPORT_LABELS[a.key] ?? []),
                a.abbreviation,
                ...(LEGACY_ABILITY_SHORT[a.key] ?? []),
            ],
        ])
    ) as Record<string, string[]>,
};

export const nameField = (): FieldDef => ({
    key: 'name',
    type: 'string',
    required: true,
});

export const textField = (key: string): FieldDef => ({ key, type: 'string' });

export const jsonField = (key: string): FieldDef => ({ key, type: 'json' });

export const abilitiesField = (): FieldDef => ({
    key: 'abilities',
    type: 'abilitiesText',
    nestedRef: { kind: 'spells', key: 'spellId' },
});

export function defineSpec({
    kind,
    fields,
    words: own,
    ...rest
}: SpecDef): ImportSpec {
    const aliases = own?.fieldAliases ?? FIELD_ALIASES[kind];

    return {
        kind,
        ...rest,
        ...(own && {
            examples: {
                neutral: own.neutralExamples,
                uk: own.ukExamples,
                en: own.enExamples,
            },
        }),
        fields: fields.map((f) => {
            const words = NUMBER_WORDS[kind]?.[f.key];

            const labels = (own?.enumLabels ?? ENUM_LABELS[kind])?.[f.key];

            return {
                ...f,
                labelKey: `contentImport.fields.${kind}.${f.key}`,
                aliases: aliases?.[f.key] ?? [],
                ...(words && { numberWords: words }),
                ...(labels && { enumLabels: labels }),
            };
        }),
    };
}
