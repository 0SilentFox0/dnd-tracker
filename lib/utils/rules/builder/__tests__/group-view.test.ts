import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
    buildGroupViews,
    sectionLocation,
    unmetDependencies,
} from '../group-view';

import type { SectionMap } from '@/lib/utils/rules/sections';

const item = (dependsOn?: { path: string; equals?: unknown }[]) => ({
    schema: z.boolean(),
    default: false,
    dependsOn,
});

const sections: SectionMap = {
    initiative: {
        owner: 'core',
        mechanic: true,
        group: 'combat',
        items: { mode: item() },
    },
    actions: {
        owner: 'core',
        mechanic: true,
        group: 'combat',
        subgroup: 'initiative',
        items: { a: item(), b: item() },
    },
    outOfCombat: {
        owner: 'core',
        mechanic: true,
        group: 'world',
        items: {
            persistResources: item(),
            longRestHitDice: item([{ path: 'outOfCombat.persistResources' }]),
        },
    },
};

describe('buildGroupViews', () => {
    it('groups keys, merges sections sharing a subgroup, counts items', () => {
        const views = buildGroupViews(
            ['system', 'initiative', 'actions', 'outOfCombat'],
            sections
        );

        expect(views.map((v) => v.group)).toEqual([
            'combat',
            'world',
            'advanced',
        ]);
        expect(views[0]).toEqual({
            group: 'combat',
            ruleCount: 3,
            subgroups: [
                { id: 'initiative', sectionKeys: ['initiative', 'actions'] },
            ],
        });
        expect(views[2]?.subgroups).toEqual([
            { id: 'system', sectionKeys: ['system'] },
        ]);
    });

    it('skips empty groups', () => {
        expect(buildGroupViews([], sections)).toEqual([]);
    });
});

describe('sectionLocation', () => {
    it('falls back to advanced and the key itself', () => {
        expect(sectionLocation('system', sections)).toEqual({
            group: 'advanced',
            subgroup: 'system',
        });
        expect(sectionLocation('actions', sections)).toEqual({
            group: 'combat',
            subgroup: 'initiative',
        });
    });
});

describe('unmetDependencies', () => {
    it('reports an item whose dependency is off, and nothing once it is on', () => {
        const off = { outOfCombat: { persistResources: false } };

        expect(unmetDependencies(['outOfCombat'], sections, off)).toEqual([
            {
                path: 'outOfCombat.longRestHitDice',
                needs: { path: 'outOfCombat.persistResources' },
            },
        ]);
        expect(
            unmetDependencies(['outOfCombat'], sections, {
                outOfCombat: { persistResources: true },
            })
        ).toEqual([]);
    });

    it('honours `equals`', () => {
        const map: SectionMap = {
            s: {
                owner: 'core',
                mechanic: true,
                items: {
                    x: item([{ path: 's.mode', equals: 'b' }]),
                    mode: item(),
                },
            },
        };

        expect(
            unmetDependencies(['s'], map, { s: { mode: 'a' } })
        ).toHaveLength(1);
        expect(
            unmetDependencies(['s'], map, { s: { mode: 'b' } })
        ).toHaveLength(0);
    });
});
