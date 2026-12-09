import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { SpellTargetingSchema } from '@/lib/utils/spells/model/schema-targeting';

const get = (slug: string) => resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 10);

const zoneOf = (slug: string) =>
    (get(slug).targeting as { zone?: Record<string, unknown> }).zone as Record<string, never>;

describe('p11d2 zone rows', () => {
    it('targeting of every changed row satisfies the schema', () => {
        for (const slug of ['forbiddance', 'private-sanctum', 'tiny-hut', 'wind-wall', 'hallow', 'forcecage', 'magic-circle'])
            expect(SpellTargetingSchema.safeParse(get(slug).targeting).success, slug).toBe(true);
    });

    it('forbiddance and private sanctum stop teleports, the sanctum also blinds the edge', () => {
        expect(zoneOf('forbiddance').blocksTeleport).toEqual({ dir: 'in' });
        expect(zoneOf('private-sanctum').blocksTeleport).toEqual({ dir: 'both' });
        expect(zoneOf('private-sanctum').terrain).toContain('blocksSight');
    });

    it('tiny hut shuts out spells of level 3 or lower', () => {
        expect(zoneOf('tiny-hut').blocksSpells).toEqual({ maxLevel: 3 });
    });

    it('wind wall stops only ammunition and thrown shots', () => {
        expect(zoneOf('wind-wall')).toMatchObject({ blocksMissiles: { groups: ['ammunition', 'thrown'] } });
        expect(zoneOf('wind-wall').terrain).toBeUndefined();
    });

    it('hallow, forcecage and magic circle carry the teleport field without a metric', () => {
        expect(zoneOf('hallow').blocksTeleport).toMatchObject({ dir: 'both' });
        expect(zoneOf('forcecage').blocksTeleport).toEqual({ dir: 'out', save: 'charisma' });
        expect(zoneOf('magic-circle').blocksTeleport).toMatchObject({ dir: 'in', save: 'charisma' });
    });
});
