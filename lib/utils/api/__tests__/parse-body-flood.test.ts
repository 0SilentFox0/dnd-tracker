import type { NextResponse } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { capIssues } from '../cap-issues';
import { parseBody } from '../parse-body';
import { safeParseInput } from '../safe-parse-input';

import '@/lib/test/install-systems';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { battleMapInputSchema } from '@/lib/schemas/battle-maps';
import { planUpdateBodySchema } from '@/lib/schemas/battle-plan';
import { castSpellSchema, createBattleSchema } from '@/lib/schemas/battles';
import { mapArtSaveSchema } from '@/lib/schemas/map-art';
import { saveScenarioContentSchema } from '@/lib/schemas/scenario';
import { boundedRecord } from '@/lib/utils/common/bounded-record';

const ANSWER_MAX = 20_000;

const refused = async (schema: z.ZodType, body: unknown) => {
    const res = (await parseBody(
        schema,
        new Request('http://localhost/api', {
            method: 'POST',
            body: JSON.stringify(body),
        }),
        undefined,
        { maxBytes: BODY_LIMITS.battleMap }
    )) as NextResponse;

    const text = await res.text();

    expect(res.status).toBe(400);
    expect(text.length).toBeLessThan(ANSWER_MAX);

    return JSON.parse(text).issues as {
        path: (string | number)[];
        message: string;
    }[];
};

const zeros = (n: number) => Array<number>(n).fill(0);

const entries = (n: number, value: unknown = 0) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, value]));

const mapWith = (over: object, header: object = {}) => ({
    name: 'Hall',
    map: { cols: 60, rows: 60, background: null, opacity: 1, ...header },
    ...over,
});

const sizeComesFirst = (() => {
    const parsed = vi.fn(() => true);

    z.array(z.unknown().refine(parsed)).max(0).safeParse([1]);

    return parsed.mock.calls.length === 0;
})();

// zod below 4.6.6 parses every entry before it looks at the size, and has no way to stop at the first error
describe.skipIf(!sizeComesFirst)('a flood is refused before it is read', () => {
    it.each<[string, z.ZodType, unknown]>([
        [
            '4.5 MB of walls',
            battleMapInputSchema,
            mapWith({ walls: zeros(2_200_000) }),
        ],
        [
            'walls within the limit',
            battleMapInputSchema,
            mapWith({ walls: zeros(80_000), bars: Array(80_000).fill('x') }),
        ],
        [
            'the doors of a map',
            battleMapInputSchema,
            mapWith({}, { doors: entries(200_000) }),
        ],
        [
            'targets and dice of a cast',
            castSpellSchema,
            {
                casterId: 'a',
                spellId: 'b',
                targetIds: zeros(250_000),
                diceRolls: Array(120_000).fill('x'),
            },
        ],
        [
            'picks of a cast',
            castSpellSchema,
            { casterId: 'a', spellId: 'b', pickedIds: entries(90_000) },
        ],
        [
            'cells of a battle plan',
            planUpdateBodySchema,
            {
                triggers: Array(30).fill({
                    id: 'a',
                    label: '',
                    when: { type: 'roundStart', round: 1 },
                    conditions: [],
                    actions: Array(10).fill({
                        type: 'terrain',
                        kind: 'wall',
                        cells: Array(400).fill('x'),
                    }),
                }),
            },
        ],
        [
            'nodes of a scenario page',
            saveScenarioContentSchema,
            {
                expectedVersion: 1,
                content: {
                    legend: [],
                    sections: [
                        {
                            id: 'a',
                            title: '',
                            played: false,
                            rows: Array(50).fill({
                                id: 'r',
                                story: { type: 'doc', content: zeros(9000) },
                                notes: { type: 'doc', content: [] },
                            }),
                        },
                    ],
                },
            },
        ],
        [
            'the art of a map',
            mapArtSaveSchema,
            { scene: { walls: entries(200_000) }, save: 0 },
        ],
    ])('%s', async (_name, schema, body) => {
        const issues = await refused(schema, body);

        expect(issues.length).toBeLessThan(5);
    });
});

describe('the answer to a wrong body is small', () => {
    it('keeps the first errors of a long list', async () => {
        const issues = await refused(
            z.object({ ids: z.array(z.string()).max(5000) }),
            { ids: zeros(5000) }
        );

        expect(issues).toHaveLength(50);
        expect(issues[0].path).toEqual(['ids', 0]);
    });

    it('cuts unknown keys, long paths and long names from the body', async () => {
        const long = 'k'.repeat(100_000);

        await refused(z.strictObject({}), entries(20_000));
        await refused(z.strictObject({}), { [long]: 1 });
        await refused(z.record(z.string(), z.array(z.string()).max(99)), {
            [long]: zeros(99),
        });
    });

    it('cuts the branches of a union but not the errors of the other fields', async () => {
        const branch = z.object({ a: z.array(z.string()).max(999) });

        const issues = await refused(
            z.object({
                u: z.union([branch, branch, branch]),
                name: z.string(),
            }),
            { u: { a: zeros(999) }, name: 1 }
        );

        expect(issues.map((i) => i.path)).toEqual([['u'], ['name']]);
    });

    it('leaves other shapes alone', () => {
        expect(capIssues(undefined)).toBeUndefined();
        expect(capIssues('text')).toBe('text');
        expect(capIssues(['a', { message: 'b', path: ['c', 1] }])).toEqual([
            'a',
            { message: 'b', path: ['c', 1] },
        ]);
    });
});

describe('a form still gets its errors', () => {
    it('names every wrong field', async () => {
        const issues = await refused(createBattleSchema, {
            name: '',
            participants: [
                { id: 'a', type: 'unit', side: 'nobody', quantity: 0 },
            ],
            turnTimerSeconds: 1,
        });

        expect(issues.map((i) => i.path.join('.'))).toEqual(
            expect.arrayContaining([
                'name',
                'participants.0.side',
                'participants.0.quantity',
                'turnTimerSeconds',
            ])
        );
    });

    it('a big map is told what is wrong with it', async () => {
        const walls = Array.from(
            { length: 25_000 },
            (_, i) => `${i % 190}:${Math.floor(i / 190)}:e`
        );

        const issues = await refused(
            battleMapInputSchema,
            mapWith({ walls: [...walls, walls[0]] }, { cols: 200, rows: 200 })
        );

        expect(issues).toHaveLength(1);
        expect(issues[0].path).toEqual(['walls']);
    });

    it('a valid big body is read whole', () => {
        const schema = z.object({ ids: z.array(z.number()).max(99_999) });

        const ids = Array.from({ length: 50_000 }, (_, i) => i);

        expect(safeParseInput(schema, { ids }).data).toEqual({ ids });
    });
});

describe('limits of a battle setup', () => {
    const unit = { id: 'a', type: 'unit', side: 'enemy' };

    const setup = (participants: unknown[]) =>
        createBattleSchema.safeParse({ name: 'x', participants }).success;

    it('the start cannot be asked for a million goblins', () => {
        expect(setup([{ ...unit, quantity: 20 }, unit])).toBe(true);
        expect(setup([{ ...unit, quantity: 1e9 }])).toBe(false);
        expect(setup(Array(50).fill({ ...unit, quantity: 100 }))).toBe(false);
    });
});

describe('boundedRecord', () => {
    const schema = boundedRecord(z.number(), 2, 3, 'too many');

    it('looks at the size before the entries', () => {
        const value = vi.fn(() => true);

        const { error } = boundedRecord(
            z.unknown().refine(value),
            2,
            3,
            'too many'
        ).safeParse({ a: 1, b: 2, c: 3 });

        expect(value).not.toHaveBeenCalled();
        expect(error?.issues.map((i) => i.message)).toEqual(['too many']);
    });

    it('checks keys and values as a record does', () => {
        expect(schema.parse({ a: 1, b: 2 })).toEqual({ a: 1, b: 2 });
        expect(schema.safeParse({ a: 'x' }).success).toBe(false);
        expect(schema.safeParse({ long: 1 }).success).toBe(false);
        expect(schema.safeParse([1]).success).toBe(false);
        expect(schema.safeParse(undefined).success).toBe(false);
        expect(schema.optional().parse(undefined)).toBeUndefined();
        expect(schema.default({}).parse(undefined)).toEqual({});
    });

    it('is a plain record in a JSON schema', () => {
        expect(z.toJSONSchema(schema, { io: 'input' })).toMatchObject({
            type: 'object',
            additionalProperties: { type: 'number' },
        });
    });
});
