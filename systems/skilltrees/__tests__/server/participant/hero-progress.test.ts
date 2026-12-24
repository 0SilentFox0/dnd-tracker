import { describe, expect, it } from 'vitest';

import { lvl, RAW } from '@/systems/skilltrees/__tests__/rules/tree/fixtures';
import { skillTreeHeroProgress } from '@/systems/skilltrees/server/participant/hero-progress';

const LEARNED = {
    h1: {
        'row-tree': {
            unlockedSkills: [
                lvl('attack', 'basic'),
                lvl('attack', 'advanced'),
                lvl('defense', 'basic'),
                lvl('light', 'basic'),
                lvl('light', 'advanced'),
                lvl('chaos', 'basic'),
            ],
        },
    },
};

const run = (ext: unknown, race = 'elf', id = 'h1') =>
    skillTreeHeroProgress({
        character: { race, row: { id } },
        campaignContext: { ext: { skilltrees: ext } } as never,
    });

const ctx = (over: object = {}) => ({
    treeByRace: { elf: { id: 'row-tree', race: 'elf', skills: RAW } },
    mainSkills: [
        { id: 'attack', role: 'attack' },
        { id: 'light', role: null, spellGroupId: 'sg' },
        { id: 'chaos', role: 'magic' },
    ],
    progress: LEARNED,
    ...over,
});

describe('skillTreeHeroProgress', () => {
    it('sums the other branches into weapon damage and takes the best magic school as spell damage', () => {
        expect(run(ctx())).toEqual({ extraDpr: { weapon: 40, spell: 50 } });
    });

    it('a branch without a magic role or spell group counts as weapon damage', () => {
        expect(run(ctx({ mainSkills: [] }))).toEqual({
            extraDpr: { weapon: 80, spell: 0 },
        });
    });

    it('a hero without learned nodes adds nothing', () => {
        expect(run(ctx(), 'elf', 'h2')).toEqual({
            extraDpr: { weapon: 0, spell: 0 },
        });
    });

    it('ignores a tree of another race', () => {
        expect(run(ctx(), 'dwarf')).toBeUndefined();
    });

    it('reports nothing without a context slice', () => {
        expect(
            skillTreeHeroProgress({
                character: { race: 'elf', row: {} },
                campaignContext: undefined,
            })
        ).toBeUndefined();
    });
});
