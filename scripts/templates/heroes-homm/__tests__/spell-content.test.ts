import { describe, expect, it } from 'vitest';

import {
    HEROES,
    packSpell,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const spells = HEROES.rows('spells').map((row) => ({
    slug: row.slug,
    description: String(row.description),
    ...packSpell(row.slug),
}));

const targetingOf = (slug: string) => packSpell(slug).definition.targeting;

describe('spell map templates and ranges', () => {
    it('has at least 48 spells in 4 schools', () => {
        expect(spells.length).toBeGreaterThanOrEqual(48);
        expect(
            [...new Set(spells.map((s) => s.groupId))].filter(Boolean).sort()
        ).toEqual(['chaos', 'darkness', 'light', 'nature']);
    });

    it('only the 6 warcries, the spells of level 0, have no school', () => {
        const unschooled = spells.filter((s) => !s.groupId);

        expect(unschooled).toHaveLength(6);
        expect(unschooled).toEqual(spells.filter((s) => s.level === 0));
    });

    it('every spell has an icon', () => {
        expect(
            HEROES.rows('spells')
                .filter((row) => !row.icon)
                .map((row) => row.slug)
        ).toEqual([]);
    });

    it('опис template-заклинання відповідає шаблону: розмір і дальність у футах, союзники в зоні, режим без карти', () => {
        const templates = spells.flatMap(({ slug, description, definition }) =>
            definition.targeting.kind === 'template'
                ? [{ slug, description, t: definition.targeting }]
                : []
        );

        expect(templates.length).toBeGreaterThanOrEqual(8);

        for (const { slug, description, t } of templates) {
            expect(description, slug).not.toMatch(
                /^(До \d+ ворогів|Усі вороги)/
            );
            expect(description, slug).toContain(`${t.size} фт`);
            expect(description, slug).toContain('включно із союзниками');
            expect(description, slug).toContain(
                `Без карти — до ${t.maxTargets} ворогів на вибір`
            );

            if (t.range)
                expect(description, slug).toContain(`у межах ${t.range} фт`);
        }
    });

    it('every template has a size up to 120 ft and zone only on templates', () => {
        for (const { slug, definition } of spells) {
            const t = definition.targeting;

            if (t.kind === 'template')
                expect(t.size, slug).toBeLessThanOrEqual(120);
            else expect('zone' in t, slug).toBe(false);
        }
    });

    it.each([
        ['fireball', 'circle', 10, 120],
        ['circle-of-winter', 'circle', 10, 60],
        ['wasp-swarm', 'circle', 5, 60],
        ['stone-spikes', 'cross', 5, 60],
        ['entangle', 'cube', 15, 60],
        ['meteor-shower', 'circle', 20, 120],
        ['earthquake', 'circle', 20, 60],
    ] as const)('%s is a %s template of %i ft', (slug, shape, size, range) => {
        expect(targetingOf(slug)).toMatchObject({
            kind: 'template',
            shape,
            size,
            range,
        });
    });

    it('circle of winter is a ring: hollow circle, its description says so', () => {
        expect(targetingOf('circle-of-winter')).toMatchObject({ hollow: true });
        expect(HEROES.bySlug('spells', 'circle-of-winter').description).toContain(
            'центральна клітинка не вражається'
        );
    });

    it('fire wall is a 30 ft line with a 3-round hazard and immediate fire damage', () => {
        const { targeting, effects } = packSpell('fire-wall').definition;

        expect(targeting).toMatchObject({
            kind: 'template',
            shape: 'line',
            size: 30,
            zone: { rounds: 3 },
        });
        expect(effects).toEqual([
            expect.objectContaining({ kind: 'dealDamage', damageType: 'fire' }),
        ]);
    });

    it('chain lightning is a chain of 4 enemies with range 60', () => {
        expect(targetingOf('chain-lightning')).toMatchObject({
            kind: 'area',
            side: 'enemy',
            maxTargets: 4,
            range: 60,
            chain: true,
        });
    });

    it.each([
        ['eldritch-arrow', 120],
        ['lightning-bolt', 120],
        ['divine-retribution', 120],
        ['weakness', 60],
        ['blindness', 60],
        ['thorny-vines', 60],
        ['haste', 60],
        ['resurrection', 60],
    ] as const)('%s has range %i', (slug, range) => {
        expect(targetingOf(slug)).toMatchObject({ range });
    });

    it.each([
        'word-of-light',
        'curse-of-the-netherworld',
        'nature-storm',
        'armageddon',
        'healing-wave',
        'forest-rebirth',
    ])('%s stays global', (slug) => {
        expect(targetingOf(slug)).not.toHaveProperty('range');
        expect([
            'allEnemies',
            'everyone',
            'allAllies',
            'allAlliesDead',
        ]).toContain(targetingOf(slug).kind);
    });
});
