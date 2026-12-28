import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_LIMITS } from '@/lib/constants/platform/ai';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { AI_HIDDEN_RULE_SECTIONS } from '@/lib/server/content/schema/ai-rule-sections';
import {
    contentSchema,
    EFFECT_KINDS,
    flagIds,
    flagOf,
    STUB_DEFS,
} from '@/lib/server/content/schema/tool-schemas';

const fitsWithin = (v: unknown, max: number) =>
    expect(JSON.stringify(v).length).toBeLessThanOrEqual(max);

const fits = (v: unknown) => fitsWithin(v, AI_LIMITS.schemaToolChars);

const fitsContent = (v: unknown) => fitsWithin(v, AI_LIMITS.schemaContentChars);

const refsResolve = (v: Record<string, unknown>) => {
    const defs = (v.$defs ?? {}) as Record<string, unknown>;

    for (const [, id] of JSON.stringify(v).matchAll(
        /"\$ref":"#\/\$defs\/([^"]+)"/g
    ))
        expect(defs, id).toHaveProperty([id]);
};

describe('contentSchema', () => {
    it.each(Object.keys(CONTENT_RESOURCES))(
        '%s create/update — вміщається, $ref валідні, здібність — заглушка',
        (kind) => {
            for (const op of ['create', 'update'] as const) {
                const s = contentSchema({ kind: kind as never, op });

                fitsContent(s);
                refsResolve(s);
            }
        }
    );

    it('юніт: Ability — заглушка з підказкою', () => {
        const s = contentSchema({ kind: 'units' }) as {
            $defs: Record<string, { description?: string }>;
        };

        expect(s.$defs.Ability.description).toContain(
            'content_schema(kind: "abilities")'
        );
    });

    it('спел: SpellEffect — заглушка з підказкою', () => {
        const s = contentSchema({ kind: 'spells' }) as {
            $defs: Record<string, { description?: string }>;
        };

        expect(s.$defs.SpellEffect.description).toContain(
            'content_schema(kind: "abilities", effectKind'
        );
    });

    it('abilities — вміщається, ефекти перелічені, а не вбудовані', () => {
        const s = contentSchema({ kind: 'abilities' });

        fitsContent(s);
        fitsWithin(s, 8000);
        refsResolve(s);
        expect(JSON.stringify(s)).toContain('modifyStat');
        expect(JSON.stringify(s)).not.toContain('"Effect.modifyStat":{"type"');
    });

    it.each(EFFECT_KINDS)('ефект %s — вміщається', (effectKind) => {
        const s = contentSchema({ kind: 'abilities', effectKind });

        fits(s);
        refsResolve(s);
    });

    it('rules і skill-tree', () => {
        // 12_339 measured without the sections the assistant cannot write
        fitsWithin(contentSchema({ kind: 'rules' }), 12_450);
        fits(contentSchema({ kind: 'skill-tree' }));

        for (const kind of ['rules', 'skill-tree'] as const)
            refsResolve(contentSchema({ kind }));
    });

    it('rules: the sections the assistant cannot write are left out', () => {
        const s = contentSchema({ kind: 'rules' }) as {
            description: string;
            properties: Record<string, unknown>;
        };

        for (const name of AI_HIDDEN_RULE_SECTIONS) {
            expect(s.properties).not.toHaveProperty(name);
            expect(s.description).toContain(name);
        }
    });

    it('невідомий effectKind → помилка з переліком', () => {
        expect(() =>
            contentSchema({ kind: 'abilities', effectKind: 'nope' })
        ).toThrow(
            expect.objectContaining({
                message: API_ERRORS.ASSISTANT_EFFECT_KIND_UNKNOWN,
                params: expect.objectContaining({
                    kind: 'nope',
                    kinds: expect.stringContaining('modifyStat'),
                }),
            })
        );
    });

    it('spells create: heavy defs are stubs pointing to def', () => {
        const s = contentSchema({ kind: 'spells', op: 'create' }) as {
            $defs: Record<string, Record<string, unknown>>;
        };

        expect(s.$defs.SpellTargeting.description).toContain(
            'def: "SpellTargeting"'
        );
        expect(s.$defs.SpellTargeting).not.toHaveProperty('properties');
    });

    it('def selector returns the real schema with other stubs kept', () => {
        const s = contentSchema({ kind: 'spells', def: 'SpellTargeting' }) as {
            description?: string;
            $defs: Record<string, Record<string, unknown>>;
        };

        expect(s.description).toBeUndefined();
        expect(JSON.stringify(s).length).toBeGreaterThan(5000);
        fits(s);
        refsResolve(s);

        expect(s.$defs.Condition.description).toContain('def: "Condition"');
        expect(s.$defs.Condition).not.toHaveProperty('properties');
    });

    it.each(STUB_DEFS)('def %s fits and resolves', (def) => {
        const s = contentSchema({ kind: 'spells', def });

        fits(s);
        refsResolve(s);
        expect(s.properties ?? s.oneOf ?? s.anyOf ?? s.allOf).toBeDefined();
    });

    it('unknown def -> 400 listing STUB_DEFS', () => {
        expect(() => contentSchema({ kind: 'spells', def: 'Nope' })).toThrow(
            expect.objectContaining({
                message: API_ERRORS.ASSISTANT_SCHEMA_DEF_UNKNOWN,
                status: 400,
                params: expect.objectContaining({
                    def: 'Nope',
                    defs: STUB_DEFS.join(', '),
                }),
            })
        );
    });

    it('def together with effectKind -> 400 invalid args', () => {
        expect(() =>
            contentSchema({
                kind: 'abilities',
                effectKind: 'flag',
                def: 'Condition',
            })
        ).toThrow(
            expect.objectContaining({
                message: API_ERRORS.INVALID_BODY,
                status: 400,
            })
        );
    });

    it('unscoped abilities and spells schemas carry no flag subsets', () => {
        for (const kind of ['abilities', 'spells'] as const) {
            const str = JSON.stringify(contentSchema({ kind }));

            expect(str).not.toContain('vsCreatureTypes');
            expect(str).not.toContain('"Effect.flag.Base"');
        }
    });

    it('unscoped flag is a stub listing every flag and pointing at flag', () => {
        const s = contentSchema({
            kind: 'abilities',
            effectKind: 'flag',
        }) as { description: string };

        expect(JSON.stringify(s).length).toBeLessThan(3000);
        expect(s.description).toContain('flag: "<flag>"');

        for (const id of flagIds()) expect(s.description).toContain(id);
    });

    it('flag ids are non-empty and unique', () => {
        const ids = flagIds();

        expect(ids.length).toBeGreaterThan(50);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it.each(flagIds())('flag %s resolves to its own small subset', (flag) => {
        const s = contentSchema({
            kind: 'abilities',
            effectKind: 'flag',
            flag,
        });

        fits(s);
        fitsWithin(s, 2500);
        refsResolve(s);
        expect(JSON.stringify(s)).toContain(`"const":"${flag}"`);
        expect(JSON.stringify(s)).not.toContain('"oneOf"');
    });

    it('subset of one flag omits other flags', () => {
        const str = JSON.stringify(
            contentSchema({
                kind: 'abilities',
                effectKind: 'flag',
                flag: 'sense',
            })
        );

        expect(str).not.toContain('"const":"advantage"');
    });

    it('flagOf reads both plain and allOf member shapes', () => {
        expect(flagOf({ properties: { flag: { const: 'x' } } })).toBe('x');
        expect(
            flagOf({ allOf: [{ properties: { flag: { const: 'y' } } }] })
        ).toBe('y');
        expect(flagOf({})).toBeUndefined();
    });

    it('unknown flag -> 400 listing known flags', () => {
        expect(() =>
            contentSchema({
                kind: 'abilities',
                effectKind: 'flag',
                flag: 'nope',
            })
        ).toThrow(
            expect.objectContaining({
                message: API_ERRORS.ASSISTANT_FLAG_UNKNOWN,
                status: 400,
                params: expect.objectContaining({
                    flag: 'nope',
                    flags: flagIds().join(', '),
                }),
            })
        );
    });

    it('flag without effectKind "flag" -> 400 invalid args', () => {
        for (const input of [
            { kind: 'abilities', flag: 'sense' },
            { kind: 'abilities', effectKind: 'modifyStat', flag: 'sense' },
            { kind: 'spells', effectKind: 'flag', flag: 'sense' },
        ] as const)
            expect(() => contentSchema(input)).toThrow(
                expect.objectContaining({
                    message: API_ERRORS.INVALID_BODY,
                    status: 400,
                })
            );
    });

    it('listFields оголошені для кожного ресурсу', () => {
        for (const r of Object.values(CONTENT_RESOURCES))
            expect(Array.isArray(r.listFields)).toBe(true);
    });
});
