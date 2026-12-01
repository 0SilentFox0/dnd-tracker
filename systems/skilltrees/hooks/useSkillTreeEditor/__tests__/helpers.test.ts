import { describe, expect, it } from 'vitest';

import type { RawTree } from '@/lib/utils/skills/progression';
import { RACIAL_BRANCH_ID } from '@/lib/utils/skills/progression';
import {
    isDraftDirty,
    startingBranches,
    toBranchInput,
} from '@/systems/skilltrees/hooks/useSkillTreeEditor/helpers';

const main = (id: string) => ({ id, name: id, color: '#fff' });

const raw = (ids: string[]) =>
    ({ mainSkills: ids.map((id) => ({ id })) }) as unknown as RawTree;

describe('toBranchInput', () => {
    it('defaults missing icon and spell group to null', () => {
        expect(toBranchInput(main('a'))).toEqual({
            id: 'a',
            name: 'a',
            color: '#fff',
            icon: null,
            spellGroupId: null,
        });
    });
});

describe('startingBranches', () => {
    it('keeps race order and drops unknown ids', () => {
        const out = startingBranches(['b', 'x', 'a'], [main('a'), main('b')]);

        expect(out.map((b) => b.id)).toEqual(['b', 'a']);
    });

    it('handles undefined', () => {
        expect(startingBranches(undefined, [main('a')])).toEqual([]);
    });
});

describe('isDraftDirty', () => {
    it('compares with the baseline when the draft is active', () => {
        const r = raw(['a']);

        expect(
            isDraftDirty({ raw: r, draftActive: true, baseline: JSON.stringify(r) })
        ).toBe(false);
        expect(isDraftDirty({ raw: r, draftActive: true, baseline: '{}' })).toBe(true);
    });

    it('is dirty for a seeded new tree only with non-racial branches', () => {
        expect(
            isDraftDirty({ raw: raw([RACIAL_BRANCH_ID]), draftActive: false, baseline: null })
        ).toBe(false);
        expect(isDraftDirty({ raw: raw(['a']), draftActive: false, baseline: null })).toBe(true);
        expect(isDraftDirty({ raw: raw(['a']), draftActive: false, baseline: '{}' })).toBe(false);
    });
});
