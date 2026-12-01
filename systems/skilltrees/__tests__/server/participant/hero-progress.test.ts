import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/skills/progression', () => ({
    normalizeTree: vi.fn((row: unknown) => ({ tree: row })),
    resolveLearned: vi.fn((_t: unknown, progress: unknown) => ({ progress })),
    branchLevels: vi.fn(() => ({ fire: 3 })),
}));

import { skillTreeHeroProgress } from '@/systems/skilltrees/server/participant/hero-progress';

const run = (ext: unknown, race = 'elf') =>
    skillTreeHeroProgress({
        character: { race, row: { id: 'h1' } },
        campaignContext: { ext: { skilltrees: ext } } as never,
    });

describe('skillTreeHeroProgress', () => {
    it('reads levels from the race tree and flags magic main skills', () => {
        const out = run({
            treeByRace: { elf: { nodes: [] } },
            mainSkills: [
                { id: 'm1', role: 'magic' },
                { id: 'm2', role: 'martial' },
            ],
        });

        expect(out).toEqual({
            levels: { fire: 3 },
            magicMainSkillIds: new Set(['m1']),
        });
    });

    it('ignores a tree of another race', () => {
        const out = run({
            treeByRace: { dwarf: { nodes: [] } },
            mainSkills: [],
        });

        expect(out?.levels).toEqual({});
    });

    it('without a context slice reports empty progress', () => {
        const out = skillTreeHeroProgress({
            character: { race: 'elf', row: {} },
            campaignContext: undefined,
        });

        expect(out).toEqual({ levels: {}, magicMainSkillIds: new Set() });
    });
});
