import { z } from 'zod';

import { classColumnIssues } from './columns';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import type { ErrorIssue } from '@/lib/constants/api-errors';
import {
    CLASS_COLUMN_KEY_RE,
    MAX_CLASS_LEVEL,
} from '@/lib/constants/characters/classes';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { AbilitiesSchema } from '@/lib/utils/battle/kit';
import { repeated } from '@/lib/utils/common/collections';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';
import { columnRefIssues } from '@/lib/utils/systems-kit/abilities';
import { hexColorSchema } from '@/lib/utils/systems-kit/schemas';
import {
    CLASS_CASTERS,
    MAX_CLASS_COLUMNS,
} from '@/systems/d20/constants/classes';
import { ClassChoicesSchema } from '@/systems/d20/rules/choices/definitions/schema';
import type { Choice } from '@/systems/d20/types/choices';
import type { ClassColumn } from '@/systems/d20/types/classes';

export function choiceColumnIssues(
    choices: readonly Choice[] | undefined,
    columns: readonly ClassColumn[] | null
): ErrorIssue[] {
    return (choices ?? []).flatMap((c, i) => {
        const scale = typeof c.count === 'object' ? c.count.scale : undefined;

        return [
            ...(scale !== undefined &&
            !(columns ?? []).some((col) => col.key === scale)
                ? [
                      {
                          path: [i, 'count'],
                          message: 'classes.validation.columnMissing',
                          params: { key: scale },
                      },
                  ]
                : []),
            ...(c.options ?? []).flatMap((o, k) =>
                columnRefIssues(o.abilities, columns).map((issue) => ({
                    ...issue,
                    path: [i, 'options', k, 'abilities', ...issue.path],
                }))
            ),
        ];
    });
}

type FeatureChoices = { choices?: readonly Choice[] };

export function classChoiceIdIssues(
    features: readonly FeatureChoices[] | undefined,
    subclasses:
        | ReadonlyArray<{ features: readonly FeatureChoices[] }>
        | undefined
): ErrorIssue[] {
    const ids = (list: readonly FeatureChoices[] | undefined) =>
        (list ?? []).flatMap((f) => (f.choices ?? []).map((c) => c.id));

    const own = ids(features);

    const ownRepeated = new Set(repeated(own));

    return [
        ...repeated(own).map((id) => ({
            path: ['features'],
            message: 'classes.validation.choiceIdRepeated',
            params: { id },
        })),
        ...(subclasses ?? []).flatMap((s, k) =>
            repeated([...own, ...ids(s.features)])
                .filter((id) => !ownRepeated.has(id))
                .map((id) => ({
                    path: ['subclasses', k, 'features'],
                    message: 'classes.validation.choiceIdRepeated',
                    params: { id },
                }))
        ),
    ];
}

const classIconSchema = z.preprocess(
    (v) => (v === '' ? null : v),
    z
        .string()
        .max(2000)
        .refine((v) => !v.startsWith('data:'), 'classes.validation.iconLink')
        .nullable()
        .optional()
);

const classColorSchema = z.preprocess(
    (v) => (v === '' ? null : v),
    hexColorSchema('classes.validation.colorFormat').nullable().optional()
);

const featureSchema = z.object({
    level: z.number().int().min(1).max(MAX_CLASS_LEVEL),
    description: z.string().max(8000).optional(),
    abilities: AbilitiesSchema,
    choices: ClassChoicesSchema.optional(),
});

const subclassSchema = z.object({
    id: z.string().min(1).max(40),
    name: z.string().trim().min(1).max(100),
    icon: classIconSchema,
    features: z.array(featureSchema).max(20).default([]),
});

export const ClassColumnSchema = z.object({
    key: z
        .string()
        .regex(CLASS_COLUMN_KEY_RE, 'classes.validation.columnKeyFormat')
        .max(40),
    label: z.string().trim().min(1).max(60),
    values: z.array(z.string().trim().max(20)).length(MAX_CLASS_LEVEL),
    pool: z
        .object({
            rest: z.enum(['short', 'long']),
            regain: z.number().int().min(1).max(10).optional(),
        })
        .optional(),
});

const columnsSchema = z.array(ClassColumnSchema).max(MAX_CLASS_COLUMNS);

const columnsIssues = (c: {
    columns?: z.infer<typeof ClassColumnSchema>[];
}): ErrorIssue[] =>
    classColumnIssues(c.columns ?? []).map((issue) => ({
        ...issue,
        path: ['columns', ...issue.path],
    }));

type FeatureLike = {
    abilities: Parameters<typeof columnRefIssues>[0];
    choices?: Parameters<typeof choiceColumnIssues>[0];
};

type TableInput = {
    columns?: z.infer<typeof ClassColumnSchema>[];
    features?: FeatureLike[];
    subclasses?: { features: FeatureLike[] }[];
};

function refsIssues(c: TableInput): ErrorIssue[] {
    // an update without columns validates the resource against the stored table
    if (c.columns === undefined) return [];

    const columns = c.columns;

    const check = (
        features: FeatureLike[] | undefined,
        base: (string | number)[]
    ) =>
        (features ?? []).flatMap((f, i) => [
            ...columnRefIssues(f.abilities, columns).map((issue) => ({
                ...issue,
                path: [...base, i, 'abilities', ...issue.path],
            })),
            ...choiceColumnIssues(f.choices, columns).map((issue) => ({
                ...issue,
                path: [...base, i, 'choices', ...issue.path],
            })),
        ]);

    return [
        ...check(c.features, ['features']),
        ...(c.subclasses ?? []).flatMap((s, k) =>
            check(s.features, ['subclasses', k, 'features'])
        ),
    ];
}

const tableIssues = (c: TableInput): ErrorIssue[] => [
    ...columnsIssues(c),
    ...refsIssues(c),
    ...classChoiceIdIssues(c.features, c.subclasses),
];

const refineTable = (c: TableInput, ctx: z.RefinementCtx) => {
    for (const issue of tableIssues(c))
        ctx.addIssue({
            code: 'custom',
            path: issue.path,
            message: issue.message,
            params: issue.params,
        });
};

const profList = z.array(z.string().max(60)).max(20).default([]);

const multiclassProfs = z
    .object({
        armor: profList,
        weapons: profList,
        skills: z
            .object({ count: z.number().int().min(0).max(18), from: profList })
            .optional(),
    })
    .optional();

const hitDieSchema = z.union([
    z.literal(6),
    z.literal(8),
    z.literal(10),
    z.literal(12),
]);

const casterSchema = z.enum(CLASS_CASTERS);

const abilityKeySchema = z.enum(ABILITY_KEYS);

const uniqueSubclassIds = (c: { subclasses?: Array<{ id: string }> }) =>
    !c.subclasses ||
    new Set(c.subclasses.map((s) => s.id)).size === c.subclasses.length;

const duplicateSubclass = {
    message: 'classes.validation.duplicateSubclass',
    path: ['subclasses'],
};

export const createClassSchema = z
    .object({
        name: z.string().trim().min(1).max(100),
        icon: classIconSchema,
        color: classColorSchema,
        hitDie: hitDieSchema.default(8),
        savingThrows: z.array(abilityKeySchema).max(6).default([]),
        proficiencies: z
            .object({
                armor: profList,
                weapons: profList,
                tools: profList,
                multiclass: multiclassProfs,
                half: z.boolean().optional(),
            })
            .prefault({}),
        skillChoices: z
            .object({
                count: z.number().int().min(0).max(18).default(0),
                from: z
                    .array(z.enum(SKILL_KEYS))
                    .max(LIST_LIMITS.parts)
                    .default([]),
            })
            .prefault({}),
        caster: casterSchema.default('none'),
        spellcastingAbility: abilityKeySchema.nullable().default(null),
        features: z.array(featureSchema).max(40).default([]),
        subclassLevel: z
            .number()
            .int()
            .min(1)
            .max(MAX_CLASS_LEVEL)
            .nullable()
            .default(null),
        subclasses: z.array(subclassSchema).max(20).default([]),
        columns: columnsSchema.default([]),
        spellList: z.string().trim().min(1).max(40).nullable().optional(),
    })
    .refine(uniqueSubclassIds, duplicateSubclass)
    .superRefine(refineTable);

export const updateClassSchema = z
    .object({
        name: z.string().trim().min(1).max(100).optional(),
        icon: classIconSchema,
        color: classColorSchema,
        hitDie: hitDieSchema.optional(),
        savingThrows: z.array(abilityKeySchema).max(6).optional(),
        proficiencies: z
            .object({
                armor: profList,
                weapons: profList,
                tools: profList,
                multiclass: multiclassProfs,
                half: z.boolean().optional(),
            })
            .optional(),
        skillChoices: z
            .object({
                count: z.number().int().min(0).max(18).default(0),
                from: z
                    .array(z.enum(SKILL_KEYS))
                    .max(LIST_LIMITS.parts)
                    .default([]),
            })
            .optional(),
        caster: casterSchema.optional(),
        spellcastingAbility: abilityKeySchema.nullable().optional(),
        features: z.array(featureSchema).max(40).optional(),
        subclassLevel: z
            .number()
            .int()
            .min(1)
            .max(MAX_CLASS_LEVEL)
            .nullable()
            .optional(),
        subclasses: z.array(subclassSchema).max(20).optional(),
        columns: columnsSchema.optional(),
        spellList: z.string().trim().min(1).max(40).nullable().optional(),
    })
    .refine(uniqueSubclassIds, duplicateSubclass)
    .superRefine(refineTable);
