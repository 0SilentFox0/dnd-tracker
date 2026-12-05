import { z } from 'zod';

import { CastObjectSchema } from '@/lib/utils/abilities/schema/cast-value';
import { EntryRoundsSchema } from '@/lib/utils/spells/model/rounds-schema';

// refines keep the generated JSON schema (OpenAPI, AI tools) small
const text = (max: number) =>
    z.string().refine((s) => s.length > 0 && s.length <= max);

const small = (min: number, max: number) =>
    z.number().refine((n) => Number.isInteger(n) && n >= min && n <= max);

const flag = z.boolean().refine((v) => v);

/** Validated in full but published as `{}`: the nested shapes would not fit the OpenAPI and AI-tool size budgets */
export const opaque = <S extends z.ZodType>(schema: S) =>
    z.custom<z.infer<S>>((v) => schema.safeParse(v).success);

const key = text(40);

const levels = small(1, 3).optional();

const TestSchema = z.strictObject({
    test: key,
    difficulty: text(20).optional(),
});

const RoundTestSchema = TestSchema.extend({
    at: z.enum(['roundStart', 'roundEnd']),
    onFail: z.union([
        z.literal('loseTurn'),
        z.strictObject({ condition: key, levels }),
        /** Corruption points the bearer's system queues for the sheet */
        z.strictObject({ pending: small(1, 3) }),
    ]),
});

const MoveTestSchema = TestSchema.extend({
    onFail: z.strictObject({ condition: key, levels }),
});

const ENTRY_INVALID = { message: 'validation.invalid' };

const tagList = z.array(key).min(1).max(6);

export const AttributeEntrySchema = z
    .object({
        condition: key,
        /** A number, or a cast formula frozen at the cast and clamped to 1..6 */
        levels: z.union([small(1, 3), opaque(CastObjectSchema)]).optional(),
        /** Entry lands only on targets carrying one of `only` and none of `except` */
        tags: opaque(
            z.strictObject({
                only: tagList.optional(),
                except: tagList.optional(),
            })
        ).optional(),
        /** +1 level per N cast SL, at least 1 level */
        perSl: small(1, 6).optional(),
        rounds: EntryRoundsSchema.optional(),
        /** Test key the bearer rolls at round end to shed the condition */
        endTest: key.optional(),
        /** Only the entry's own endTest or the end of `rounds` removes it */
        lock: flag.optional(),
        roundTest: opaque(RoundTestSchema).optional(),
        /** A test the bearer rolls when it moves; a failure stops it where it stood */
        moveTest: opaque(MoveTestSchema).optional(),
        /** A test each target rolls before the entry lands; `wounded` limits it to targets the cast hurt */
        resist: opaque(
            TestSchema.extend({ when: z.literal('wounded').optional() })
        ).optional(),
        /** Applied once when `rounds` run out */
        then: opaque(
            z.strictObject({
                condition: key,
                levels,
                rounds: EntryRoundsSchema.optional(),
            })
        ).optional(),
        /** Strength of a hold, counted from the caster */
        strength: opaque(EntryRoundsSchema).optional(),
        /** A target already carrying `condition` gets `swap` instead */
        ifState: opaque(z.strictObject({ condition: key, swap: key })).optional(),
        breakOnDamage: flag.optional(),
    })
    .refine(
        (e) => !e.lock || e.rounds !== undefined || e.endTest !== undefined,
        ENTRY_INVALID
    )
    .refine((e) => !e.then || e.rounds !== undefined, ENTRY_INVALID)
    .refine(
        (e) =>
            e.roundTest?.onFail !== 'loseTurn' || e.roundTest.at === 'roundStart',
        ENTRY_INVALID
    );

export type AttributeEntry = z.infer<typeof AttributeEntrySchema>;
