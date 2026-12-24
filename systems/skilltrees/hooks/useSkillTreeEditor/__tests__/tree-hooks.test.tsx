// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBranchActions } from '../useBranchActions';
import { useTreeDraft } from '../useTreeDraft';
import { useTreeModel } from '../useTreeModel';

import type { RawTree } from '@/systems/skilltrees/rules/tree';
import { RACIAL_BRANCH_ID } from '@/systems/skilltrees/rules/tree';
import * as treeEdit from '@/systems/skilltrees/rules/progression';
import type { MainSkill } from '@/types/main-skills';
import type { Race } from '@/types/races';
import type { Skill } from '@/types/skills';

const mocks = vi.hoisted(() => ({
    notify: vi.fn(),
    mutateAsync: vi.fn(),
}));

vi.mock('@/lib/hooks/common', () => ({ useNotify: () => mocks.notify }));

vi.mock('@/lib/hooks/skills', () => ({
    useCreateMainSkill: () => ({ mutateAsync: mocks.mutateAsync }),
}));

const main = (id: string) =>
    ({
        id,
        name: `Main ${id}`,
        color: '#abc',
        icon: null,
    }) as unknown as MainSkill;

const skill = (id: string, over: Partial<Skill> = {}) =>
    ({ id, name: `Skill ${id}`, icon: '', ...over }) as unknown as Skill;

const race = (name: string, availableSkills: string[] = []) =>
    ({ name, availableSkills }) as unknown as Race;

const branchIds = (raw: RawTree) => raw.mainSkills.map((b) => b.id);

beforeEach(() => vi.clearAllMocks());

describe('useTreeModel', () => {
    it('has no tree until both raw and tree id exist', () => {
        const raw = treeEdit.emptyTree('Elf', []);

        const base = { race: 'Elf', mainSkillIds: [], skillIds: [] };

        expect(
            renderHook(() => useTreeModel({ ...base, raw: null, treeId: 't' }))
                .result.current.tree
        ).toBeNull();
        expect(
            renderHook(() => useTreeModel({ ...base, raw, treeId: null }))
                .result.current.tree
        ).toBeNull();
        expect(
            renderHook(() => useTreeModel({ ...base, raw, treeId: 't' })).result
                .current.tree
        ).not.toBeNull();
    });

    it('returns no errors without a raw tree', () => {
        const { result } = renderHook(() =>
            useTreeModel({
                raw: null,
                treeId: null,
                race: null,
                mainSkillIds: [],
                skillIds: [],
            })
        );

        expect(result.current.errors).toEqual([]);
    });

    it('flags branches and skills missing from the library', () => {
        let raw = treeEdit.emptyTree('Elf', [
            { id: 'gone', name: 'Gone', color: '#fff' },
        ]);

        raw = treeEdit.setCellSkill(
            raw,
            { kind: 'level', branchId: 'gone', level: 'basic' },
            { id: 'ghost', name: 'Ghost' }
        );

        const { result } = renderHook(() =>
            useTreeModel({
                raw,
                treeId: 't',
                race: 'Elf',
                mainSkillIds: [],
                skillIds: [],
            })
        );

        expect(result.current.errors).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ code: 'unknownBranch', ref: 'gone' }),
                expect.objectContaining({ code: 'unknownSkill', ref: 'ghost' }),
            ])
        );
    });

    it('is clean when everything is known', () => {
        const raw = treeEdit.emptyTree('Elf', [
            { id: 'm1', name: 'M1', color: '#fff' },
        ]);

        const { result } = renderHook(() =>
            useTreeModel({
                raw,
                treeId: 't',
                race: 'Elf',
                mainSkillIds: ['m1'],
                skillIds: [],
            })
        );

        expect(result.current.errors).toEqual([]);
    });
});

describe('useTreeDraft', () => {
    const mains = [main('m1'), main('m2')];

    const base = { mainSkills: mains, trees: [], treesLoaded: true };

    it('waits for the trees to load before seeding', () => {
        const { result } = renderHook(() =>
            useTreeDraft({
                ...base,
                races: [race('Elf')],
                trees: undefined,
                treesLoaded: false,
            })
        );

        expect(result.current.current).toBeNull();
    });

    it('defaults to the first race and seeds a new tree with its starting branches (unsaved, so dirty)', () => {
        const { result } = renderHook(() =>
            useTreeDraft({
                ...base,
                races: [race('Elf', ['m2']), race('Orc')],
            })
        );

        expect(result.current.activeRace).toBe('Elf');
        expect(result.current.current?.treeId).toBe('new');
        expect(branchIds(result.current.current!.raw)).toContain('m2');
        expect(branchIds(result.current.current!.raw)).not.toContain('m1');
        expect(result.current.dirty).toBe(true);
    });

    it('seeds from the stored tree of the active race', () => {
        const stored = treeEdit.emptyTree('Orc', [
            { id: 'm1', name: 'M1', color: '#fff' },
        ]);

        const { result } = renderHook(() =>
            useTreeDraft({
                ...base,
                races: [race('Elf'), race('Orc')],
                trees: [{ id: 'tree-orc', race: 'Orc', skills: stored }],
            })
        );

        act(() => result.current.selectRace('Orc'));

        expect(result.current.current?.treeId).toBe('tree-orc');
        expect(branchIds(result.current.current!.raw)).toContain('m1');
        expect(result.current.dirty).toBe(false);
    });

    it('becomes dirty after an edit and clean again after reset', () => {
        const stored = treeEdit.emptyTree('Elf', []);

        const { result } = renderHook(() =>
            useTreeDraft({
                ...base,
                races: [race('Elf')],
                trees: [{ id: 't1', race: 'Elf', skills: stored }],
            })
        );

        act(() =>
            result.current.update((r) =>
                treeEdit.addBranch(r, { id: 'm1', name: 'M1', color: '#fff' })
            )
        );

        expect(result.current.dirty).toBe(true);
        expect(branchIds(result.current.current!.raw)).toContain('m1');

        act(() => result.current.reset());

        expect(result.current.dirty).toBe(false);
        expect(branchIds(result.current.current!.raw)).not.toContain('m1');
    });

    it('treats a never-saved tree with real branches as dirty, racial-only as clean', () => {
        const { result } = renderHook(() =>
            useTreeDraft({ ...base, races: [race('Elf')] })
        );

        expect(branchIds(result.current.current!.raw)).toEqual([
            RACIAL_BRANCH_ID,
        ]);
        expect(result.current.dirty).toBe(false);

        act(() =>
            result.current.update((r) =>
                treeEdit.addBranch(r, { id: 'm1', name: 'M1', color: '#fff' })
            )
        );

        expect(result.current.dirty).toBe(true);
    });

    it('drops the draft when another race is selected', () => {
        const { result } = renderHook(() =>
            useTreeDraft({
                ...base,
                races: [race('Elf'), race('Orc')],
            })
        );

        act(() =>
            result.current.update((r) =>
                treeEdit.addBranch(r, { id: 'm1', name: 'M1', color: '#fff' })
            )
        );

        act(() => result.current.selectRace('Orc'));

        expect(result.current.activeRace).toBe('Orc');
        expect(branchIds(result.current.current!.raw)).not.toContain('m1');
    });

    it('ignores update when there is nothing seeded', () => {
        const { result } = renderHook(() =>
            useTreeDraft({
                ...base,
                races: [],
            })
        );

        const fn = vi.fn();

        act(() => result.current.update(fn));

        expect(fn).not.toHaveBeenCalled();
        expect(result.current.current).toBeNull();
    });
});

describe('useBranchActions', () => {
    const setup = (
        over: { skills?: Skill[]; mainSkills?: MainSkill[] } = {}
    ) => {
        const update = vi.fn();

        const { result } = renderHook(() =>
            useBranchActions({
                campaignId: 'c1',
                skills: over.skills ?? [skill('s1', { icon: 'i.png' })],
                mainSkills: over.mainSkills ?? [main('m1')],
                update,
            })
        );

        const run = (index = 0, raw: RawTree = treeEdit.emptyTree('Elf', [])) =>
            (update.mock.calls[index][0] as (r: RawTree) => RawTree)(raw);

        return { result, update, run };
    };

    it('setCell puts the library skill (with its icon) into the cell', () => {
        const { result, run } = setup();

        act(() => result.current.setCell({ kind: 'ultimate' }, 's1'));

        expect(run().ultimateSkill).toEqual({
            id: 's1',
            name: 'Skill s1',
            icon: 'i.png',
        });
    });

    it('setCell with null or an unknown skill clears the cell', () => {
        const { result, run } = setup();

        const filled = treeEdit.setCellSkill(
            treeEdit.emptyTree('Elf', []),
            { kind: 'ultimate' },
            { id: 's1', name: 'S1' }
        );

        act(() => result.current.setCell({ kind: 'ultimate' }, null));
        act(() => result.current.setCell({ kind: 'ultimate' }, 'nope'));

        expect(run(0, filled).ultimateSkill).toBeNull();
        expect(run(1, filled).ultimateSkill).toBeNull();
    });

    it('setCell falls back to the id when the skill has no name', () => {
        const { result, run } = setup({ skills: [skill('s9', { name: '' })] });

        act(() => result.current.setCell({ kind: 'ultimate' }, 's9'));

        expect(run().ultimateSkill).toMatchObject({ id: 's9', name: 's9' });
    });

    it('addBranch adds a known main skill and ignores an unknown id', () => {
        const { result, update, run } = setup();

        act(() => result.current.addBranch('missing'));

        expect(update).not.toHaveBeenCalled();

        act(() => result.current.addBranch('m1'));

        expect(branchIds(run())).toContain('m1');
    });

    it('removeBranch and moveBranch delegate to the tree edit helpers', () => {
        const { result, run } = setup();

        const raw = treeEdit.emptyTree('Elf', [
            { id: 'a', name: 'A', color: '#fff' },
            { id: 'b', name: 'B', color: '#fff' },
        ]);

        act(() => result.current.removeBranch('a'));
        act(() => result.current.moveBranch('b', -1));

        expect(branchIds(run(0, raw))).not.toContain('a');
        expect(branchIds(run(1, raw)).slice(0, 2)).toEqual(['b', 'a']);
    });

    it('createBranch creates the main skill, adds it as a branch and reports success', async () => {
        mocks.mutateAsync.mockResolvedValue({
            id: 'new',
            name: 'Fresh',
            color: '#123',
            icon: null,
        });

        const { result, run } = setup();

        let ok: boolean | undefined;

        await act(async () => {
            ok = await result.current.createBranch({
                name: 'Fresh',
                color: '#123',
            });
        });

        expect(ok).toBe(true);
        expect(mocks.mutateAsync).toHaveBeenCalledWith({
            name: 'Fresh',
            color: '#123',
        });
        expect(branchIds(run())).toContain('new');
    });

    it('createBranch sends the icon only when given', async () => {
        mocks.mutateAsync.mockResolvedValue({
            id: 'new',
            name: 'F',
            color: '#1',
        });

        const { result } = setup();

        await act(async () => {
            await result.current.createBranch({
                name: 'F',
                color: '#1',
                icon: 'x.png',
            });
        });

        expect(mocks.mutateAsync).toHaveBeenCalledWith({
            name: 'F',
            color: '#1',
            icon: 'x.png',
        });
    });

    it('createBranch notifies and returns false when creation fails', async () => {
        mocks.mutateAsync.mockRejectedValue(new Error('boom'));

        const { result, update } = setup();

        let ok: boolean | undefined;

        await act(async () => {
            ok = await result.current.createBranch({ name: 'F', color: '#1' });
        });

        expect(ok).toBe(false);
        expect(mocks.notify).toHaveBeenCalledWith('boom');
        expect(update).not.toHaveBeenCalled();
    });
});
