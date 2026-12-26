import { describe, expect, it } from 'vitest';

import { factorOneOf } from '@/lib/server/content/schema/factor-one-of';
import { toJsonSchemas } from '@/lib/server/content/schema/json-schema';

type Schema = Record<string, unknown>;

const obj = (properties: Schema, required?: string[]): Schema => ({
    type: 'object',
    properties,
    ...(required ? { required } : {}),
});

const K = { type: 'string', const: 'x', description: 'd'.repeat(200) };

const T = { $ref: '#/components/schemas/T' };

const members = (): Schema[] => [
    obj({ kind: K, target: T, a: { type: 'integer' } }, ['kind', 'a']),
    obj({ kind: K, target: T, b: { type: 'string' } }, ['kind']),
    obj({ kind: K, target: T, c: { type: 'boolean' } }),
];

const refBase = (p = '#/components/schemas/') => ({ $ref: `${p}X.Base` });

const expandMember = (m: Schema, comps: Record<string, Schema>): Schema => {
    const all = m.allOf as Schema[] | undefined;

    if (!all) return m;

    const [{ $ref }, rest] = all as [{ $ref: string }, Schema];

    const base = comps[$ref.split('/').pop() as string];

    return {
        type: 'object',
        properties: {
            ...(base.properties as Schema),
            ...((rest.properties as Schema) ?? {}),
        },
        ...(rest.required ? { required: rest.required } : {}),
    };
};

const sortKeys = (v: unknown): unknown =>
    Array.isArray(v)
        ? v.map(sortKeys)
        : v && typeof v === 'object'
          ? Object.fromEntries(
                Object.entries(v)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([k, x]) => [k, sortKeys(x)])
            )
          : v;

describe('factorOneOf', () => {
    it('moves properties shared by all members into a Base component', () => {
        const out = factorOneOf({ X: { oneOf: members() } });

        expect(out['X.Base']).toEqual(obj({ kind: K, target: T }));

        const [first, second, third] = (out.X.oneOf as Schema[]) ?? [];

        expect(first).toEqual({
            allOf: [
                refBase(),
                { type: 'object', properties: { a: { type: 'integer' } }, required: ['kind', 'a'] },
            ],
        });
        expect(second.allOf).toBeDefined();
        expect((third.allOf as Schema[])[1]).toEqual({
            type: 'object',
            properties: { c: { type: 'boolean' } },
        });
    });

    it('uses the given ref prefix', () => {
        const out = factorOneOf(
            { X: { oneOf: members() } },
            { prefix: '#/$defs/' }
        );

        expect(JSON.stringify(out.X)).toContain('"$ref":"#/$defs/X.Base"');
    });

    it('leaves out a property missing from one member', () => {
        const ms = members();

        delete (ms[2].properties as Schema).target;

        const out = factorOneOf({ X: { oneOf: ms } });

        expect(out['X.Base']).toEqual(obj({ kind: K }));
    });

    it('does not touch a component with a $ref member', () => {
        const input = { X: { oneOf: [...members(), { $ref: '#/x' }] } };

        expect(factorOneOf(input)).toEqual(input);
    });

    it('does not touch a component with additionalProperties:false', () => {
        const ms = members();

        ms[0].additionalProperties = false;

        const input = { X: { oneOf: ms } };

        expect(factorOneOf(input)).toEqual(input);
    });

    it('does not touch a component with fewer than 3 members', () => {
        const input = { X: { oneOf: members().slice(0, 2) } };

        expect(factorOneOf(input)).toEqual(input);
    });

    it('does not touch a component without common properties', () => {
        const input = {
            X: {
                oneOf: [
                    obj({ a: { type: 'string' } }),
                    obj({ b: { type: 'string' } }),
                    obj({ c: { type: 'string' } }),
                ],
            },
        };

        expect(factorOneOf(input)).toEqual(input);
    });
});

describe('factorOneOf on built schemas', () => {
    const plain = toJsonSchemas([], { factor: false });

    const factored = toJsonSchemas([]);

    it('Effect.flag is factored and round-trips to the original members', () => {
        expect(factored['Effect.flag.Base']).toBeDefined();

        const before = plain['Effect.flag'].oneOf as Schema[];

        const after = factored['Effect.flag'].oneOf as Schema[];

        expect(after).toHaveLength(before.length);
        after.forEach((m, i) =>
            expect(sortKeys(expandMember(m, factored))).toEqual(
                sortKeys(before[i])
            )
        );
    });

    it('every $ref resolves', () => {
        for (const [, id] of JSON.stringify(factored).matchAll(
            /"\$ref":"#\/components\/schemas\/([^"]+)"/g
        ))
            expect(factored, id).toHaveProperty([id]);
    });

    it('skips a component when X.Base already exists', () => {
        const existing = obj({ z: { type: 'string' } });

        const input = { X: { oneOf: members() }, 'X.Base': existing };

        expect(factorOneOf(input)).toEqual(input);
    });

    it.each(['description', 'additionalProperties', 'minProperties'])(
        'skips a component whose member carries %s',
        (key) => {
            const ms = members();

            ms[1] = { ...ms[1], [key]: key === 'description' ? 'x' : 1 };

            const input = { X: { oneOf: ms } };

            expect(factorOneOf(input)).toEqual(input);
        }
    );
});
