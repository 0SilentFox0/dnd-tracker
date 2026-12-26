import { describe, expect, it, vi } from 'vitest';

import { upsertHero } from '../heroes';

import heroes from '@/data/templates/demo-5e/heroes.json';
import classes from '@/data/templates/srd-5.2/classes.json';
import type { DemoHero } from '@/lib/schemas/content/demo-pack';

describe('upsertHero', () => {
    it.each(heroes.map((hero) => [hero.name, hero] as const))(
        '%s: the scores of the pack are in the columns and in characteristics',
        async (_, hero) => {
            const upsert = vi.fn();

            const tx = {
                gameClass: {
                    findUniqueOrThrow: async () =>
                        classes.find((c) => c.name === hero.class),
                },
                character: { upsert },
            };

            await upsertHero(
                tx as never,
                { ...hero, choices: {} } as unknown as DemoHero,
                {
                    campaignId: 'c1',
                    userId: 'u1',
                    maxLevel: 20,
                    srdId: (_kind, name) => name,
                    rangerSpells: [],
                }
            );

            const expected = { ...hero.scores, armorClass: hero.armorClass };

            const { create, update } = upsert.mock.calls[0][0];

            for (const row of [create, update])
                expect(row).toMatchObject({
                    ...expected,
                    characteristics: expected,
                });
        }
    );
});
