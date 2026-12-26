// @vitest-environment happy-dom
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import {
    answerWindows,
    createStore,
    itSavesByHand,
} from '@/lib/test/manual-save-table';
import { useSkillTreeEditor } from '@/systems/skilltrees/hooks';
import { buildTreeJson } from '@/systems/skilltrees/rules/tree';
import {
    TREE_CONFLICT_KEY,
    treeVersion,
} from '@/systems/skilltrees/rules/tree-version';

const stores = vi.hoisted(
    () => ({}) as { tree: ReturnType<typeof createStore> }
);

/** What the server keeps under each mark: the body it was sent, as the real service stores it. */
const bodies = new Map<string, unknown>();

const rowNow = () => ({
    id: 'row',
    campaignId: 'c',
    race: 'Elf',
    createdAt: '',
    skills:
        bodies.get(stores.tree.mark) ??
        buildTreeJson({
            id: 'row',
            race: 'Elf',
            branches: [
                {
                    id: 'attack',
                    name: 'Attack',
                    color: 'red',
                    outer: [stores.tree.mark],
                },
            ],
        }),
});

vi.mock('@/systems/skilltrees/api/skill-trees', () => ({
    getSkillTrees: async () => [rowNow()],
    updateSkillTree: (body: {
        skills: { mainSkills: unknown };
        expected?: string;
    }) => {
        const sent = JSON.stringify(body.skills);

        const mark =
            ['first', 'second'].find((m) => sent.includes(`"${m}"`)) ??
            'stored';

        const fresh = body.expected === treeVersion(rowNow().skills);

        if (fresh) bodies.set(mark, { ...body.skills, id: 'row', race: 'Elf' });

        return stores.tree.write(
            fresh ? stores.tree.version : -1,
            mark,
            rowNow,
            TREE_CONFLICT_KEY
        );
    },
}));

const races = [{ id: 'r1', name: 'Elf', availableSkills: ['attack'] }];

const mainSkills = [{ id: 'attack', name: 'Attack', color: 'red' }];

const skills = ['stored', 'first', 'second'].map((id) => ({
    id,
    name: id,
    mainSkillId: 'attack',
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/races', () => ({ useRaces: () => ({ data: races }) }));
vi.mock('@/systems/skilltrees/hooks/useMainSkills', () => ({
    useMainSkills: () => ({ data: mainSkills }),
    useCreateMainSkill: () => ({}),
}));
vi.mock('@/systems/skilltrees/hooks/useSkills', () => ({
    useSkills: () => ({ data: skills }),
}));

afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
        QueryClientProvider,
        {
            client: new QueryClient({
                defaultOptions: { queries: { retry: false } },
            }),
        },
        createElement(
            ConfirmContext.Provider,
            { value: answerWindows },
            children
        )
    );

itSavesByHand('skill tree', () => {
    stores.tree = createStore('stored');
    bodies.clear();

    return {
        open: async () => {
            const { result, unmount } = renderHook(
                () => useSkillTreeEditor('c'),
                { wrapper }
            );

            const slot = () =>
                result.current.view.tree?.grid.get('attack')?.outer[0];

            await waitFor(() => {
                if (slot() !== stores.tree.mark)
                    throw new Error('the tree is not loaded');
            });

            return {
                edit: (mark) =>
                    result.current.actions.setCell(
                        {
                            kind: 'slot',
                            branchId: 'attack',
                            circle: 'outer',
                            index: 0,
                        },
                        mark
                    ),
                dirty: () => result.current.state.dirty,
                press: () => void result.current.actions.save(),
                close: unmount,
                tookTheirs: () =>
                    !result.current.state.dirty && slot() === stores.tree.mark,
            };
        },
        stored: () => stores.tree.mark,
        changes: () => stores.tree.version - 1,
        next: (answer) => stores.tree.answers.push(answer),
        hold: stores.tree.hold,
    };
});
