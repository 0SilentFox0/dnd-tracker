import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { SpellTargetingSchema } from '@/lib/utils/spells/model/fields/targeting';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 10);

const zoneOf = (slug: string) =>
    (get(slug).targeting as { zone?: Record<string, unknown> }).zone as Record<
        string,
        never
    >;

describe('p11d2 zone rows', () => {
    it('targeting of every changed row satisfies the schema', () => {
        for (const slug of [
            'forbiddance',
            'private-sanctum',
            'tiny-hut',
            'wind-wall',
            'hallow',
            'forcecage',
            'magic-circle',
        ])
            expect(
                SpellTargetingSchema.safeParse(get(slug).targeting).success,
                slug
            ).toBe(true);
    });

    it('forbiddance and private sanctum stop teleports, the sanctum also blinds the edge', () => {
        expect(zoneOf('forbiddance').blocksTeleport).toEqual({ dir: 'in' });
        expect(zoneOf('private-sanctum').blocksTeleport).toEqual({
            dir: 'both',
        });
        expect(zoneOf('private-sanctum').terrain).toContain('blocksSight');
    });

    it('tiny hut shuts out spells of level 3 or lower', () => {
        expect(zoneOf('tiny-hut').blocksSpells).toEqual({ maxLevel: 3 });
    });

    it('wind wall stops only ammunition and thrown shots', () => {
        expect(zoneOf('wind-wall')).toMatchObject({
            blocksMissiles: { groups: ['ammunition', 'thrown'] },
        });
        expect(zoneOf('wind-wall').terrain).toBeUndefined();
    });

    it('hallow, forcecage and magic circle carry the teleport field without a metric', () => {
        expect(zoneOf('hallow').blocksTeleport).toMatchObject({ dir: 'both' });
        expect(zoneOf('forcecage').blocksTeleport).toEqual({
            dir: 'out',
            save: 'charisma',
        });
        expect(zoneOf('magic-circle').blocksTeleport).toMatchObject({
            dir: 'in',
            save: 'charisma',
        });
    });
});

describe('p11d2 gas, burn and steer rows', () => {
    it('gas clouds carry the gas tag', () => {
        for (const slug of [
            'fog-cloud',
            'stinking-cloud',
            'cloudkill',
            'incendiary-cloud',
        ])
            expect(zoneOf(slug).gas, slug).toBe(true);
    });

    it('web burns on fire, incendiary cloud can be steered', () => {
        expect(zoneOf('web').burnsOn).toEqual(['fire']);
        expect(zoneOf('incendiary-cloud').move).toMatchObject({
            by: 'drift',
            steer: true,
        });
    });

    it('create or destroy water offers rain or dispersing gas at the aim', () => {
        const row = get('create-or-destroy-water');

        const choose = (row.spellEffects ?? []).find(
            (e) => e.kind === 'chooseOne'
        ) as { options: { kind: string }[] };

        expect(choose.options.map((o) => o.kind)).toEqual(
            expect.arrayContaining(['setWeather', 'disperseZones'])
        );
        expect((row.targeting as { kind: string }).kind).toBe('template');
    });
});
