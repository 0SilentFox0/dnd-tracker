import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import {
    SpellResolutionSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

interface Row {
    slug: string;
    targeting?: unknown;
    resolution?: unknown;
}

const spells: Row[] = JSON.parse(
    fs.readFileSync(
        path.join(process.cwd(), 'data/templates/grim-d100/spells.json'),
        'utf8'
    )
);

describe('grim-d100 part 4 rows', () => {
    it('every authored targeting and resolution validates', () => {
        for (const s of spells) {
            if (s.targeting)
                expect(
                    SpellTargetingSchema.safeParse(s.targeting).success,
                    s.slug
                ).toBe(true);

            if (s.resolution)
                expect(
                    SpellResolutionSchema.safeParse(s.resolution).success,
                    s.slug
                ).toBe(true);
        }
    });

    it('Spirit Whirl limits damage to undead and breaks everyone', () => {
        const row = spells.find((s) => s.slug === 'spirit-whirl') as
            | { targeting?: Record<string, unknown>; casting: { magic: { tagged?: unknown; attribute?: unknown } } }
            | undefined;

        expect(row?.targeting).not.toHaveProperty('filter');
        expect(row?.casting.magic.tagged).toEqual({ only: ['undead'] });
        expect(row?.casting.magic.attribute).toMatchObject({
            condition: 'broken',
        });
    });
});
