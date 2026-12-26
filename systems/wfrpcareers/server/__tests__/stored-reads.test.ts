import type { Career } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { WFRP_CONTENT_REFS } from '@/systems/wfrpcareers/server/content/refs';
import { toCareerData } from '@/systems/wfrpcareers/server/content/row';

const profile = {
    careerTable: [{ max: 40, careerId: 'k1', gone: true }],
    talents: ['f1'],
    sizeClass: 'big',
};

const db = {
    race: { findMany: async () => [{ name: 'Elf', profile }] },
    career: { findMany: async () => [] },
    feat: { findMany: async () => [] },
    character: { findMany: async () => [] },
};

const refsOf = (kind: string) =>
    WFRP_CONTENT_REFS.find((r) => r.kind === kind)!;

describe('a species profile with an unreadable part', () => {
    it('still uses its careers and feats', async () => {
        expect(
            (await refsOf('careers').referenced(db as never, 'c1')).has('k1')
        ).toBe(true);
        expect(
            (await refsOf('feats').referenced(db as never, 'c1')).has('f1')
        ).toBe(true);
    });

    it('still reports the refs that lead nowhere', async () => {
        expect(await refsOf('feats').dangling!(db as never, 'c1')).toEqual([
            'races Elf: dangling profile refs f1',
        ]);
    });
});

describe('career tiers read field by field', () => {
    const tier = (name: string) => ({
        name,
        characteristics: ['ws'],
        skills: ['athletics'],
        talents: ['t'],
        trappings: ['rope'],
    });

    const read = (tiers: unknown[]) =>
        toCareerData({ id: 'k1', name: 'A', tiers } as unknown as Career).tiers;

    it('keeps every tier in its place when one value is unreadable', () => {
        const tiers = read([
            { ...tier('One'), characteristics: ['ws', 'gone'] },
            tier('Two'),
        ]);

        expect(tiers).toEqual([tier('One'), tier('Two')]);
    });

    it('keeps the place of a tier that is not an object', () => {
        expect(read(['broken', tier('Two')])[1]).toEqual(tier('Two'));
    });
});
