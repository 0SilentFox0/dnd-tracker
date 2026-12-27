import { z } from 'zod';

import { droppedPaths, tooDeep } from './check';
import { PACK_LIMITS } from './limits';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import {
    type CustomMechanic,
    CustomMechanicSchema,
    MAX_MECHANICS,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_MECHANIC_IDS } from '@/lib/utils/rules/mechanics/ready/ids';
import { READY_SCALE_IDS } from '@/lib/utils/rules/scales/ready/ids';
import { upgradeLegacyScales } from '@/lib/utils/rules/scales/ready/upgrade-names';
import {
    MAX_SCALES,
    type Scale,
    ScaleSchema,
} from '@/lib/utils/rules/scales/schema';
import {
    CustomConditionSchema,
    MAX_CONDITIONS,
} from '@/lib/utils/rules/section-shapes';
import type { EntryProblem, PackKind } from '@/types/rules-share';

export type CustomCondition = z.output<typeof CustomConditionSchema>;

export { MAX_CONDITIONS };

const entries = (max: number) => z.array(z.unknown()).max(max);

const MECHANIC_ENTRIES = MAX_MECHANICS + READY_MECHANIC_IDS.length;

const SCALE_ENTRIES = MAX_SCALES + READY_SCALE_IDS.length;

export const MAX_PACK_ENTRIES =
    MECHANIC_ENTRIES + SCALE_ENTRIES + MAX_CONDITIONS;

/** The envelope only: every entry is checked on its own by `readEntry` */
export const RulesPackSchema = z.strictObject({
    format: z.literal('critnest.rules', {
        message: 'errors.rulesPackFormat',
    }),
    v: z.literal(1, {
        error: ({ input }) =>
            input === undefined
                ? 'errors.rulesPackFormat'
                : 'errors.rulesPackNewer',
    }),
    system: z.strictObject({
        key: z.string().max(60),
        modules: z.array(z.string().max(60)).max(LIST_LIMITS.refs),
    }),
    refs: z
        .array(
            z.strictObject({
                id: z.templateLiteral(['ref:', z.number().int().min(0)]),
                kind: z.enum(['units', 'spells']),
                name: z.string().max(200),
            })
        )
        .max(LIST_LIMITS.refs)
        .optional(),
    mechanics: entries(MECHANIC_ENTRIES),
    scales: entries(SCALE_ENTRIES),
    conditions: entries(MAX_CONDITIONS),
});

export type RulesPack = z.output<typeof RulesPackSchema>;

export type PackRef = NonNullable<RulesPack['refs']>[number];

const SCHEMAS = {
    mechanic: CustomMechanicSchema,
    scale: ScaleSchema,
    condition: CustomConditionSchema,
};

const NEWER_KEYS = new Set(['kind', 'event', 'flag', 'type']);

const valueAt = (raw: unknown, path: readonly PropertyKey[]) =>
    path.reduce<unknown>(
        (node, key) => (node as Record<PropertyKey, unknown> | null)?.[key],
        raw
    );

/** A value of `kind`, `event`, `flag` or `type` this program does not know */
function isUnknownKind(
    issue: z.core.$ZodIssue,
    raw: unknown,
    base: readonly PropertyKey[] = []
): boolean {
    const path = [...base, ...issue.path];

    if (issue.code === 'invalid_union') {
        if ('discriminator' in issue && issue.discriminator)
            return (
                NEWER_KEYS.has(issue.discriminator) &&
                typeof valueAt(raw, path) === 'string'
            );

        return issue.errors.some((branch) =>
            branch.some((inner) => isUnknownKind(inner, raw, path))
        );
    }

    return (
        issue.code === 'invalid_value' &&
        NEWER_KEYS.has(String(path.at(-1))) &&
        typeof valueAt(raw, path) === 'string'
    );
}

function problemOf(error: z.ZodError, raw: unknown): EntryProblem {
    if (error.issues.some((issue) => isUnknownKind(issue, raw)))
        return { code: 'newer' };

    return {
        code: 'invalid',
        issues: error.issues.map(({ path, message }) => ({
            path: path.join('.'),
            message,
        })),
    };
}

type EntryValue = CustomMechanic | Scale | CustomCondition;

type ReadEntry =
    | { ok: true; value: EntryValue; unknown: string[] }
    | { ok: false; problem: EntryProblem };

export function readEntry(kind: PackKind, raw: unknown): ReadEntry {
    // depth first: everything after it walks the value recursively
    if (
        tooDeep(raw, PACK_LIMITS.depth) ||
        new TextEncoder().encode(JSON.stringify(raw)).length >
            PACK_LIMITS.entryBytes
    )
        return { ok: false, problem: { code: 'tooBig' } };

    const upgraded = upgradeLegacyScales(raw);

    const parsed = SCHEMAS[kind].safeParse(upgraded);

    return parsed.success
        ? {
              ok: true,
              value: parsed.data,
              unknown: droppedPaths(upgraded, parsed.data),
          }
        : { ok: false, problem: problemOf(parsed.error, upgraded) };
}
