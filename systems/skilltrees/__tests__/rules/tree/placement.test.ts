import { describe, expect, it } from 'vitest';

import { RAW } from './fixtures';

import { skillPlacements } from '@/systems/skilltrees/rules/tree';

describe('skillPlacements', () => {
    it('місце скіла в деревах: рівні гілки, кола, раса, ультимейт; перше входження виграє', () => {
        const map = skillPlacements([
            { id: 'a', skills: RAW },
            { id: 'b', skills: RAW },
        ]);

        expect(map.get('atk-a')).toEqual({
            group: 0,
            label: 'skills.print.placement.branchLevel',
            params: { tier: expect.any(String) },
        });
        expect(map.get('o1')).toEqual({
            group: 1,
            label: 'skills.print.placement.outer',
        });
        expect(map.get('m1')).toEqual({
            group: 2,
            label: 'skills.print.placement.middle',
        });
        expect(map.get('i1')).toEqual({
            group: 3,
            label: 'skills.print.placement.inner',
        });
        expect(map.get('r-b')).toEqual({
            group: 4,
            label: 'skills.print.placement.racial',
            params: { tier: expect.any(String) },
        });
        expect(map.get('ult')).toEqual({
            group: 5,
            label: 'skills.print.placement.ultimate',
        });
        expect(map.has('nope')).toBe(false);
    });
});
