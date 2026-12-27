import { describe, expect, it } from 'vitest';

import { dmSectionsFor } from '@/lib/constants/campaign/campaigns';
import { RAIL_ICONS } from '@/lib/constants/campaign/rail-icons';
import { campaignSectionContext } from '@/lib/utils/campaigns/game-navigation';
import {
    activeRailKey,
    campaignRailGroups,
    isFlyout,
    type RailGroup,
} from '@/lib/utils/campaigns/rail-model';

const SYSTEM = { key: 'd20', modules: ['skilltrees', 'artifactsets'] };

const base = {
    id: 'c1',
    isDM: true,
    context: {
        isTemplate: false,
        classesEnabled: false,
        compendium: true,
        system: SYSTEM,
    },
    hasWorld: false,
    acquaintancesEnabled: false,
    demoCopy: false,
};

const keysOf = (groups: RailGroup[], id: string) =>
    (groups.find((g) => g.id === id)?.entries ?? []).flatMap((e) =>
        isFlyout(e) ? [e.key, ...e.items.map((i) => i.key)] : [e.key]
    );

describe('campaignRailGroups for the DM', () => {
    it('orders by importance: core, libraries, extras', () => {
        const groups = campaignRailGroups(base);

        expect(groups.map((g) => g.id)).toEqual(['game', 'libraries', 'extras']);
        expect(keysOf(groups, 'game')).toEqual([
            'overview',
            'characters',
            'battles',
            'world',
            'scenario',
            'journal',
        ]);
        expect(keysOf(groups, 'extras')).toEqual([
            'show',
            'music',
            'acquaintances',
            'graph',
            'ai',
        ]);
        expect(keysOf(groups, 'libraries')).toContain('compendium');
    });

    it('points the DM world at the dm route and overview at the campaign root', () => {
        const game = campaignRailGroups(base)[0].entries;

        const href = (key: string) =>
            game.find((e) => e.key === key && !isFlyout(e)) as { href: string };

        expect(href('overview').href).toBe('/campaigns/c1');
        expect(href('world').href).toBe('/campaigns/c1/dm/world');
        expect(href('scenario').href).toBe('/campaigns/c1/dm/scenario');
    });

    it('drops game sections and heroes for templates', () => {
        const groups = campaignRailGroups({
            ...base,
            context: { isTemplate: true, classesEnabled: false, system: SYSTEM },
        });

        const game = keysOf(groups, 'game');

        expect(game).not.toContain('scenario');
        expect(game).not.toContain('battles');
        expect(game).not.toContain('show');
        expect(keysOf(groups, 'heroes')).toEqual([]);
        expect(groups.map((g) => g.id)).not.toContain('heroes');
    });

    it('hides skills in class campaigns and shows class libraries', () => {
        const groups = campaignRailGroups({
            ...base,
            context: { isTemplate: false, classesEnabled: true, system: SYSTEM },
        });

        const libs = keysOf(groups, 'libraries');

        expect(libs).not.toContain('skills');
        expect(libs).toEqual(
            expect.arrayContaining([
                'character',
                'races',
                'classes',
                'backgrounds',
                'feats',
            ])
        );
    });

    it('collapses a flyout with one item into a plain leaf', () => {
        const groups = campaignRailGroups(base);

        const itemsMagic = groups
            .find((g) => g.id === 'libraries')
            ?.entries.find((e) => e.key === 'itemsMagic');

        expect(itemsMagic && isFlyout(itemsMagic)).toBe(true);

        const only = campaignRailGroups({
            ...base,
            context: { isTemplate: false, classesEnabled: true, system: SYSTEM },
        })
            .find((g) => g.id === 'libraries')
            ?.entries.filter((e) => e.key === 'character');

        expect(only?.every((e) => isFlyout(e))).toBe(true);
    });

    it.each([
        ['dnd5e', true],
        ['homm', true],
        ['wfrp', false],
    ])('%s: the compendium import is listed = %s', (key, listed) => {
        const groups = campaignRailGroups({
            ...base,
            context: campaignSectionContext({
                kind: 'campaign',
                rules: { system: { key } },
                mapLibraryEnabled: false,
            }),
        });

        expect(keysOf(groups, 'libraries').includes('compendium')).toBe(listed);
    });

    it('omits ai for demo copies', () => {
        expect(keysOf(campaignRailGroups({ ...base, demoCopy: true }), 'game')).not.toContain('ai');
    });
});

describe('campaignRailGroups for a player', () => {
    const player = { ...base, isDM: false };

    it('has only overview and journal without battle or world', () => {
        const groups = campaignRailGroups(player);

        expect(keysOf(groups, 'game')).toEqual([
            'overview',
            'my-character',
            'journal',
        ]);
        expect(keysOf(groups, 'extras')).toEqual(['player-show', 'rule-book']);
    });

    it('adds battle and world when available', () => {
        const groups = campaignRailGroups({
            ...player,
            activeBattleId: 'b1',
            hasWorld: true,
        });

        const game = groups[0].entries as { key: string; href: string }[];

        expect(game.map((e) => e.key)).toEqual([
            'overview',
            'battle',
            'my-character',
            'player-world',
            'journal',
        ]);
        expect(game[1].href).toBe('/campaigns/c1/battles/b1');
    });

    it('shows only the read-only player libraries', () => {
        const libs = keysOf(campaignRailGroups(player), 'libraries');

        expect(libs).toEqual(expect.arrayContaining(['spells', 'units']));
        expect(libs).not.toContain('skills');
        expect(libs).not.toContain('artifacts');
        expect(libs).not.toContain('rules');
    });
});

describe('activeRailKey', () => {
    const groups = campaignRailGroups(base);

    it.each([
        ['/campaigns/c1', 'overview'],
        ['/campaigns/c1/', 'overview'],
        ['/campaigns/c1/dm/system/skills/s1', 'skills'],
        ['/campaigns/c1/dm/world', 'world'],
        ['/campaigns/c1/dm/characters/ch1', 'characters'],
        ['/campaigns/c1/journal', 'journal'],
        ['/campaigns/c1/unknown', null],
    ])('%s -> %s', (path, key) => {
        expect(activeRailKey(path, groups)).toBe(key);
    });

    it('highlights careers on its system page', () => {
        const wfrp = campaignRailGroups({
            ...base,
            context: { isTemplate: false, classesEnabled: false, system: { key: 'wfrp' } },
        });

        expect(activeRailKey('/campaigns/c1/dm/system/careers', wfrp)).toBe('careers');
    });
});

describe('rail coverage', () => {
    it('lists every section the DM may open that has a registry entry', () => {
        const groups = campaignRailGroups(base);

        const hrefs = groups.flatMap((g) =>
            g.entries.flatMap((e) => (isFlyout(e) ? e.items : [e]).map((l) => l.href))
        );

        expect(hrefs.some((h) => h.endsWith('/dm/spell-groups'))).toBe(true);

        for (const s of dmSectionsFor(base.context).filter((x) => ['spells', 'units', 'races'].includes(x.path)))
            expect(hrefs.some((h) => h.endsWith(`/${s.path}`))).toBe(true);
    });

    it('has an icon for every rail key', () => {
        for (const g of campaignRailGroups(base))
            for (const e of g.entries)
                for (const l of isFlyout(e) ? [e, ...e.items] : [e])
                    expect(RAIL_ICONS[l.key], l.key).toBeTruthy();
    });
});
