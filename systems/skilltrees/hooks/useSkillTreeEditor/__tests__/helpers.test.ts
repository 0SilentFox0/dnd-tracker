import { describe, expect, it } from 'vitest';

import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import {
    buildEditorView,
    isDraftDirty,
    skillName,
    startingBranches,
    toBranchInput,
} from '@/systems/skilltrees/hooks/useSkillTreeEditor/helpers';
import * as treeEdit from '@/systems/skilltrees/rules/progression';
import type { RawTree } from '@/systems/skilltrees/rules/tree';
import { RACIAL_BRANCH_ID } from '@/systems/skilltrees/rules/tree';
import type { MainSkill, Skill } from '@/systems/skilltrees/types';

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
            isDraftDirty({
                raw: r,
                draftActive: true,
                baseline: stableStringify(r),
            })
        ).toBe(false);
        expect(
            isDraftDirty({ raw: r, draftActive: true, baseline: '{}' })
        ).toBe(true);
    });

    it('is dirty for a seeded new tree only with non-racial branches', () => {
        expect(
            isDraftDirty({
                raw: raw([RACIAL_BRANCH_ID]),
                draftActive: false,
                baseline: null,
            })
        ).toBe(false);
        expect(
            isDraftDirty({
                raw: raw(['a']),
                draftActive: false,
                baseline: null,
            })
        ).toBe(true);
        expect(
            isDraftDirty({
                raw: raw(['a']),
                draftActive: false,
                baseline: '{}',
            })
        ).toBe(false);
    });
});

describe('skillName', () => {
    it('prefers the name and falls back to the id', () => {
        expect(skillName({ id: 's', name: 'Fireball' } as Skill)).toBe(
            'Fireball'
        );
        expect(skillName({ id: 's', name: '' } as Skill)).toBe('s');
    });
});

describe('buildEditorView', () => {
    const skills = [
        {
            id: 's1',
            name: 'One',
            icon: '',
            mainSkillId: 'm1',
            abilitySummary: ['x'],
        },
        { id: 's2', name: '' },
    ] as unknown as Skill[];

    const mains = [
        { id: 'm1', name: 'M1', color: '#1', icon: 'i.png' },
        { id: 'm2', name: 'M2', color: '#2' },
    ] as unknown as MainSkill[];

    it('normalises library skills (null icon, empty summary, id as name)', () => {
        const view = buildEditorView({
            raw: null,
            tree: null,
            errors: [],
            skills,
            mainSkills: mains,
        });

        expect(view.librarySkills).toEqual([
            {
                id: 's1',
                name: 'One',
                icon: null,
                mainSkillId: 'm1',
                summary: ['x'],
            },
            {
                id: 's2',
                name: 's2',
                icon: null,
                mainSkillId: null,
                summary: [],
            },
        ]);
    });

    it('has no locations without a raw tree', () => {
        const view = buildEditorView({
            raw: null,
            tree: null,
            errors: [],
            skills,
            mainSkills: mains,
        });

        expect(view.locations.size).toBe(0);
    });

    it('lists only main skills that are not already branches of the tree', () => {
        const view = buildEditorView({
            raw: null,
            tree: { branches: [{ id: 'm1' }] } as never,
            errors: [],
            skills,
            mainSkills: mains,
        });

        expect(view.availableBranches).toEqual([
            { id: 'm2', name: 'M2', color: '#2', icon: null },
        ]);
    });

    it('indexes where each skill sits in the raw tree', () => {
        const raw = treeEdit.setCellSkill(
            treeEdit.emptyTree('Elf', [{ id: 'm1', name: 'M1', color: '#1' }]),
            { kind: 'level', branchId: 'm1', level: 'basic' },
            { id: 's1', name: 'One' }
        );

        const view = buildEditorView({
            raw,
            tree: null,
            errors: [],
            skills,
            mainSkills: mains,
        });

        expect(view.locations.get('s1')).toEqual([
            { kind: 'level', branchId: 'm1', level: 'basic' },
        ]);
    });
});
