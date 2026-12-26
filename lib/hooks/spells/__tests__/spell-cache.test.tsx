// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Spell } from '@/types/content/spells';

const api = vi.hoisted(() => ({
    getSpells: vi.fn(),
    getSpellRows: vi.fn(),
    getSpellRefs: vi.fn(),
    getSpellsByIds: vi.fn(),
    getSpell: vi.fn(),
    createSpell: vi.fn(),
    updateSpell: vi.fn(),
    moveSpellToGroup: vi.fn(),
    removeSpellFromGroup: vi.fn(),
    updateSpellAppearance: vi.fn(),
}));

vi.mock('@/lib/api/spells', () => api);

import {
    useMoveSpellToGroup,
    useRemoveSpellFromGroup,
    useSpell,
    useSpellRefs,
    useSpells,
    useSpellsByIds,
    useUpdateSpell,
    useUpdateSpellAppearance,
} from '@/lib/hooks/spells';
import { useCreateSpell, useSpellRows } from '@/lib/hooks/spells/useSpells';
import { spellListRow } from '@/lib/utils/spells/list-row';
import { spellListRef } from '@/lib/utils/spells/refs';

const spell = (over: Partial<Spell>) =>
    ({ lists: [], groupId: null, spellGroup: null, ...over }) as Spell;

const FIRE = { id: 'g1', name: 'Fire', color: '#f00', icon: 'flame' };

const LIGHT = spell({ id: 'light', name: 'Light', level: 0 });

const BOLT = spell({ id: 'bolt', name: 'Bolt', level: 1 });

const WISH = spell({ id: 'wish', name: 'Wish', level: 9 });

const rows = [LIGHT, BOLT, WISH];

async function open() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
        () => ({
            list: useSpells('c'),
            rows: useSpellRows('c'),
            refs: useSpellRefs('c'),
            book: useSpellsByIds('c', ['bolt', 'wish']),
            other: useSpellsByIds('c', ['light']),
            detail: useSpell('c', 'bolt'),
            update: useUpdateSpell('c', 'bolt'),
            create: useCreateSpell('c'),
            move: useMoveSpellToGroup('c'),
            leave: useRemoveSpellFromGroup('c'),
            appearance: useUpdateSpellAppearance('c', 'bolt', ''),
        }),
        { wrapper }
    );

    await waitFor(() =>
        expect(
            [
                result.current.list,
                result.current.rows,
                result.current.refs,
                result.current.book,
                result.current.other,
                result.current.detail,
            ].every((q) => q.isSuccess)
        ).toBe(true)
    );

    const full = [
        api.getSpells,
        api.getSpellRows,
        api.getSpellRefs,
        api.getSpell,
    ];

    [...full, api.getSpellsByIds].forEach((get) => get.mockClear());

    return {
        client,
        result,
        expectOnlyItsBook: async () => {
            await waitFor(() =>
                expect(api.getSpellsByIds.mock.calls).toEqual([
                    ['c', ['bolt', 'wish']],
                ])
            );
            full.forEach((get) => expect(get).not.toHaveBeenCalled());
        },
    };
}

describe('a saved spell goes into the cache', () => {
    beforeEach(() => {
        api.getSpells.mockResolvedValue(rows);
        api.getSpellRows.mockResolvedValue(rows.map(spellListRow));
        api.getSpellRefs.mockResolvedValue(rows.map(spellListRef));
        api.getSpellsByIds.mockImplementation(async (_: string, ids: string[]) =>
            rows.filter((s) => ids.includes(s.id))
        );
        api.getSpell.mockResolvedValue(BOLT);
    });

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('update: the libraries and the record change, only books with the spell load again', async () => {
        const { result, expectOnlyItsBook } = await open();

        const answer = { ...BOLT, name: 'Big Bolt', lists: ['wizard'] };

        api.updateSpell.mockResolvedValue(answer);
        await act(() => result.current.update.mutateAsync({}));

        await waitFor(() => expect(result.current.detail.data).toEqual(answer));
        expect(result.current.list.data?.map((s) => s.name)).toEqual([
            'Light',
            'Big Bolt',
            'Wish',
        ]);
        await waitFor(() =>
            expect(result.current.rows.data?.[1]).toEqual(spellListRow(answer))
        );
        expect(result.current.refs.data?.[1]).toEqual({
            id: 'bolt',
            name: 'Big Bolt',
            level: 1,
            lists: ['wizard'],
        });
        await expectOnlyItsBook();
    });

    it('update: a new level moves the row', async () => {
        const { result } = await open();

        api.updateSpell.mockResolvedValue({ ...BOLT, level: 10 });
        await act(() => result.current.update.mutateAsync({}));

        await waitFor(() =>
            expect(result.current.list.data?.at(-1)?.id).toBe('bolt')
        );
        expect(result.current.refs.data?.at(-1)?.id).toBe('bolt');
    });

    it('create: the new spell is added', async () => {
        const { result } = await open();

        api.createSpell.mockResolvedValue(
            spell({ id: 'mend', name: 'Mend', level: 0 })
        );
        await act(() => result.current.create.mutateAsync({} as never));

        await waitFor(() =>
            expect(result.current.list.data?.map((s) => s.id)).toEqual([
                'light',
                'mend',
                'bolt',
                'wish',
            ])
        );
        await waitFor(() =>
            expect(result.current.rows.data?.map((s) => s.id)).toEqual([
                'light',
                'mend',
                'bolt',
                'wish',
            ])
        );
        expect(api.getSpells).not.toHaveBeenCalled();
        expect(api.getSpellRows).not.toHaveBeenCalled();
        expect(api.getSpellRefs).not.toHaveBeenCalled();
        expect(api.getSpellsByIds).not.toHaveBeenCalled();
    });

    it('two writes answered in reverse order leave the newer row', async () => {
        const { client, result } = await open();

        const older = Promise.withResolvers<Spell>();

        api.moveSpellToGroup.mockReturnValueOnce(older.promise);
        api.removeSpellFromGroup.mockResolvedValueOnce(BOLT);

        await act(async () => {
            result.current.move.mutate({ spellId: 'bolt', groupId: 'g1' });
            result.current.leave.mutate('bolt');
            await new Promise((resolve) => setTimeout(resolve, 10));
            older.resolve({ ...BOLT, groupId: 'g1', spellGroup: FIRE });
        });

        await waitFor(() => expect(client.isMutating()).toBe(0));
        expect(result.current.list.data?.[1].spellGroup).toBeNull();
        expect(result.current.refs.data?.[1]).not.toHaveProperty('spellGroup');
        expect(result.current.detail.data?.spellGroup).toBeNull();
    });

    it('group moves and the appearance text use the answer too', async () => {
        const { result, expectOnlyItsBook } = await open();

        api.moveSpellToGroup.mockResolvedValue({
            ...BOLT,
            groupId: 'g1',
            spellGroup: FIRE,
        });
        await act(() =>
            result.current.move.mutateAsync({ spellId: 'bolt', groupId: 'g1' })
        );
        await waitFor(() =>
            expect(result.current.refs.data?.[1].spellGroup).toEqual({
                name: 'Fire',
                icon: 'flame',
            })
        );
        await expectOnlyItsBook();

        api.removeSpellFromGroup.mockResolvedValue(BOLT);
        await act(() => result.current.leave.mutateAsync('bolt'));
        await waitFor(() =>
            expect(result.current.list.data?.[1].spellGroup).toBeNull()
        );

        api.updateSpellAppearance.mockResolvedValue({
            ...BOLT,
            appearanceDescription: 'blue spark',
        });
        act(() => result.current.appearance.saveText('blue spark'));
        await waitFor(() =>
            expect(result.current.list.data?.[1].appearanceDescription).toBe(
                'blue spark'
            )
        );
        expect(api.getSpells).not.toHaveBeenCalled();
    });
});
