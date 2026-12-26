// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmContext } from '@/lib/hooks/common/confirm-context';
import { createMainSkill } from '@/systems/skilltrees/api/main-skills';
import * as updateApi from '@/systems/skilltrees/api/skill-trees';
import { useSkillTreeEditor } from '@/systems/skilltrees/hooks';
import { buildTreeJson } from '@/systems/skilltrees/rules/tree';

vi.mock('@/systems/skilltrees/api/skill-trees');

let races: Array<{ id: string; name: string; availableSkills: string[] }> = [
    { id: 'r1', name: 'Ельф', availableSkills: ['attack'] },
];

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/races', () => ({ useRaces: () => ({ data: races }) }));
vi.mock('@/systems/skilltrees/hooks/useMainSkills', () => ({
    useMainSkills: () => ({
        data: [
            { id: 'attack', name: 'Напад', color: 'red' },
            { id: 'defense', name: 'Захист', color: 'blue' },
        ],
    }),
    useCreateMainSkill: () => ({
        mutateAsync: (data: { name: string; color: string }) =>
            createMainSkill('c', data),
    }),
}));
vi.mock('@/systems/skilltrees/hooks/useSkills', () => ({
    useSkills: () => ({
        data: [
            { id: 'o1', name: 'Кровопуск', mainSkillId: 'attack' },
            { id: 'o2', name: 'Шквал', mainSkillId: 'attack' },
            { id: 'api', name: 'З API', icon: '/i.png', mainSkillId: 'attack' },
        ],
    }),
}));

const notify = vi.fn(async () => {});

const confirm = vi.fn(async () => true);

vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNotify: () => notify,
    useConfirm: () => confirm,
}));

vi.mock('@/systems/skilltrees/api/main-skills', () => ({
    createMainSkill: vi.fn(async () => {
        throw new Error('Назва зайнята');
    }),
}));

afterEach(cleanup);

const rowWith = (outer: string[]) => ({
    id: 'row',
    campaignId: 'c',
    race: 'Ельф',
    createdAt: '',
    skills: buildTreeJson({
        id: 'row',
        race: 'Ельф',
        branches: [{ id: 'attack', name: 'Напад', color: 'red', outer }],
    }),
});

function setup() {
    const qc = new QueryClient();

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>
            <ConfirmContext.Provider value={confirm}>
                {children}
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

    return { qc, ...renderHook(() => useSkillTreeEditor('c'), { wrapper }) };
}

describe('useSkillTreeEditor', () => {
    beforeEach(() => vi.clearAllMocks());

    it('leaving the page asks once a cell is edited', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith(['o1']),
        ] as never);

        const { result } = setup();

        const leave = () => {
            const event = new Event('beforeunload', { cancelable: true });

            window.dispatchEvent(event);

            return event.defaultPrevented;
        };

        await waitFor(() => expect(result.current.view.tree).toBeTruthy());
        expect(leave()).toBe(false);

        act(() =>
            result.current.actions.setCell(
                { kind: 'slot', branchId: 'attack', circle: 'outer', index: 1 },
                'o2'
            )
        );

        expect(leave()).toBe(true);
    });

    it('рефетч зі зміненим деревом не перезаписує незбережені правки', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith(['o1']),
        ] as never);

        const { qc, result } = setup();

        await waitFor(() =>
            expect(result.current.view.tree?.grid.get('attack')?.outer[0]).toBe(
                'o1'
            )
        );

        act(() =>
            result.current.actions.setCell(
                { kind: 'slot', branchId: 'attack', circle: 'outer', index: 1 },
                'o2'
            )
        );

        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith(['o1', 'o1-changed-on-server']),
        ] as never);
        await act(() =>
            qc.invalidateQueries({ queryKey: ['skill-trees', 'c'] })
        );
        await waitFor(() =>
            expect(vi.mocked(updateApi.getSkillTrees)).toHaveBeenCalledTimes(2)
        );

        expect(result.current.view.tree?.grid.get('attack')?.outer).toEqual([
            'o1',
            'o2',
            null,
        ]);
        expect(result.current.state.dirty).toBe(true);
    });

    it('без дерева — стартові гілки з race.availableSkills, збереження з id "new"', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([] as never);
        vi.mocked(updateApi.updateSkillTree).mockResolvedValue({
            id: 'row',
            race: 'Ельф',
            skills: buildTreeJson({ id: 'row', race: 'Ельф', branches: [] }),
        });

        const { result } = setup();

        await waitFor(() =>
            expect(result.current.view.tree?.branches.map((b) => b.id)).toEqual(
                ['attack']
            )
        );

        await act(() => result.current.actions.save());

        expect(
            vi.mocked(updateApi.updateSkillTree).mock.calls[0][0]
        ).toMatchObject({ campaignId: 'c', treeId: 'new', race: 'Ельф' });
    });

    it('дубль скіла дає помилку й блокує save', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith(['o1']),
        ] as never);

        const { result } = setup();

        await waitFor(() => expect(result.current.view.tree).not.toBeNull());

        act(() =>
            result.current.actions.setCell(
                { kind: 'level', branchId: 'attack', level: 'basic' },
                'o1'
            )
        );

        expect(result.current.view.errors).toContainEqual({
            code: 'duplicateSkill',
            ref: 'o1',
        });

        await act(() => result.current.actions.save());
        expect(updateApi.updateSkillTree).not.toHaveBeenCalled();
    });

    it('add / move / remove гілки', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith([]),
        ] as never);

        const { result } = setup();

        await waitFor(() =>
            expect(
                result.current.view.availableBranches.map((b) => b.id)
            ).toEqual(['defense'])
        );

        act(() => result.current.actions.addBranch('defense'));
        act(() => result.current.actions.moveBranch('defense', -1));
        expect(result.current.view.tree?.branches.map((b) => b.id)).toEqual([
            'defense',
            'attack',
        ]);

        act(() => result.current.actions.removeBranch('attack'));
        expect(result.current.view.tree?.branches.map((b) => b.id)).toEqual([
            'defense',
        ]);
    });

    it('нове дерево без гілок не позначене як незбережене; зі стартовими гілками — позначене', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([] as never);
        races = [{ id: 'r1', name: 'Орк', availableSkills: [] }];

        const empty = setup();

        await waitFor(() =>
            expect(empty.result.current.view.tree).not.toBeNull()
        );
        expect(empty.result.current.state.dirty).toBe(false);

        races = [{ id: 'r1', name: 'Ельф', availableSkills: ['attack'] }];

        const seeded = setup();

        await waitFor(() =>
            expect(seeded.result.current.view.tree).not.toBeNull()
        );
        expect(seeded.result.current.state.dirty).toBe(true);
    });

    it('гілка й іконка скіла з відповіді API', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith([]),
        ] as never);

        const { result } = setup();

        await waitFor(() =>
            expect(result.current.view.librarySkills.length).toBe(3)
        );

        expect(
            result.current.view.librarySkills.find((s) => s.id === 'api')
        ).toMatchObject({
            name: 'З API',
            icon: '/i.png',
            mainSkillId: 'attack',
        });
    });

    it('помилка створення гілки — повідомлення, без необробленого відхилення', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith([]),
        ] as never);

        const { result } = setup();

        await waitFor(() => expect(result.current.view.tree).not.toBeNull());

        let ok = true;

        await act(async () => {
            ok = await result.current.actions.createBranch({
                name: 'Нова',
                color: '#fff',
            });
        });

        expect(ok).toBe(false);
        expect(notify).toHaveBeenCalledWith('Назва зайнята');
    });

    it('вдале створення гілки повертає true і додає її', async () => {
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith([]),
        ] as never);
        vi.mocked(createMainSkill).mockResolvedValueOnce({
            id: 'shadow',
            name: 'Тінь',
            color: '#000',
            icon: null,
        } as never);

        const { result } = setup();

        await waitFor(() => expect(result.current.view.tree).not.toBeNull());

        let ok = false;

        await act(async () => {
            ok = await result.current.actions.createBranch({
                name: 'Тінь',
                color: '#000',
            });
        });

        expect(ok).toBe(true);
        expect(result.current.view.tree?.branches.map((b) => b.id)).toContain(
            'shadow'
        );
    });

    it('зміна раси з незбереженими правками питає; «ні» — лишаємося з правками', async () => {
        races = [
            { id: 'r1', name: 'Ельф', availableSkills: ['attack'] },
            { id: 'r2', name: 'Орк', availableSkills: [] },
        ];
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith(['o1']),
        ] as never);

        const { result } = setup();

        await waitFor(() => expect(result.current.view.tree).not.toBeNull());

        act(() =>
            result.current.actions.setCell(
                { kind: 'slot', branchId: 'attack', circle: 'outer', index: 1 },
                'o2'
            )
        );

        confirm.mockResolvedValueOnce(false);
        await act(() => result.current.actions.setRace('Орк'));

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(result.current.state.race).toBe('Ельф');
        expect(result.current.state.dirty).toBe(true);

        await act(() => result.current.actions.setRace('Орк'));

        expect(result.current.state.race).toBe('Орк');
        races = [{ id: 'r1', name: 'Ельф', availableSkills: ['attack'] }];
    });

    it('без правок раса змінюється без питання', async () => {
        races = [
            { id: 'r1', name: 'Ельф', availableSkills: ['attack'] },
            { id: 'r2', name: 'Орк', availableSkills: [] },
        ];
        vi.mocked(updateApi.getSkillTrees).mockResolvedValue([
            rowWith(['o1']),
        ] as never);

        const { result } = setup();

        await waitFor(() => expect(result.current.view.tree).not.toBeNull());
        await act(() => result.current.actions.setRace('Орк'));

        expect(confirm).not.toHaveBeenCalled();
        expect(result.current.state.race).toBe('Орк');
        races = [{ id: 'r1', name: 'Ельф', availableSkills: ['attack'] }];
    });
});
