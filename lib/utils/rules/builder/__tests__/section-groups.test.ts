import { describe, expect, it } from 'vitest';

import { groupSectionKeys } from '../section-groups';

import type { RulesSection, SectionMap } from '@/lib/utils/rules/sections';

const section = (group?: RulesSection['group']): RulesSection => ({
    owner: 'core',
    mechanic: true,
    items: {},
    group,
});

describe('groupSectionKeys', () => {
    const sections: SectionMap = {
        a: section('world'),
        b: section('combat'),
        c: section(),
        d: section('combat'),
    };

    it('orders groups, keeps key order, puts ungrouped under advanced', () => {
        expect(groupSectionKeys(['a', 'b', 'c', 'd'], sections)).toEqual([
            { group: 'combat', keys: ['b', 'd'] },
            { group: 'world', keys: ['a'] },
            { group: 'advanced', keys: ['c'] },
        ]);
    });

    it('drops empty groups', () => {
        expect(groupSectionKeys(['a'], sections)).toEqual([
            { group: 'world', keys: ['a'] },
        ]);
    });

    it('treats a key missing from the map as advanced', () => {
        expect(groupSectionKeys(['zzz'], sections)).toEqual([
            { group: 'advanced', keys: ['zzz'] },
        ]);
    });
});
