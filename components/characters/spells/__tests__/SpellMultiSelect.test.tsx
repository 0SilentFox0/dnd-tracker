// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
    getSpells: vi.fn(),
    getSpellRefs: vi.fn(),
    getSpellsByIds: vi.fn(),
}));

vi.mock('@/lib/api/spells', () => api);
vi.mock('@/lib/hooks/spells/useSpellMechanics', () => ({
    useSpellMechanics: () => (spell: { dice?: number }) => [
        `dice ${spell.dice}`,
    ],
}));

import { SpellMultiSelect } from '@/components/characters/spells/SpellMultiSelect';

const ref = (id: string) => ({
    id,
    name: id.toUpperCase(),
    level: 1,
    lists: [],
});

const book = (id: string, dice: number) => ({ ...ref(id), dice });

function open(ids: string[]) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const view = (selected: string[]) => (
        <QueryClientProvider client={client}>
            <SpellMultiSelect
                campaignId="c"
                selectedSpellIds={selected}
                onSelectionChange={() => undefined}
            />
        </QueryClientProvider>
    );

    const { rerender } = render(view(ids));

    return { select: (next: string[]) => rerender(view(next)) };
}

describe('SpellMultiSelect', () => {
    beforeEach(() => {
        api.getSpellRefs.mockResolvedValue(['bolt', 'light', 'wish'].map(ref));
    });

    afterEach(() => {
        cleanup();
        vi.resetAllMocks();
    });

    it('loads the light list and the selected spells only', async () => {
        api.getSpellsByIds.mockResolvedValue([book('bolt', 3)]);
        open(['bolt']);

        expect(await screen.findByText('dice 3')).toBeTruthy();
        expect(screen.getByText('BOLT')).toBeTruthy();
        expect(api.getSpellsByIds.mock.calls).toEqual([['c', ['bolt']]]);
        expect(api.getSpells).not.toHaveBeenCalled();
    });

    it('the other cards stay while a newly picked spell loads', async () => {
        api.getSpellsByIds.mockResolvedValueOnce([book('bolt', 3)]);

        const { select } = open(['bolt']);

        await screen.findByText('dice 3');

        const next = Promise.withResolvers<unknown[]>();

        api.getSpellsByIds.mockReturnValueOnce(next.promise);
        select(['bolt', 'wish']);
        expect(screen.getByText('dice 3')).toBeTruthy();
        expect(screen.queryByText('WISH')).toBeNull();

        next.resolve([book('wish', 5), book('bolt', 3)]);
        await screen.findByText('dice 5');
        expect(
            screen.getAllByText(/^dice/).map((card) => card.textContent)
        ).toEqual(['dice 3', 'dice 5']);
    });

    it('a first pick is not announced as an empty selection', async () => {
        const { select } = open([]);

        expect(screen.getByText('spells.selected.empty')).toBeTruthy();
        await waitFor(() =>
            expect(screen.getByText('characters.spells.choose')).toBeTruthy()
        );
        expect(api.getSpellsByIds).not.toHaveBeenCalled();

        api.getSpellsByIds.mockReturnValueOnce(new Promise(() => undefined));
        select(['bolt']);
        expect(screen.queryByText('spells.selected.empty')).toBeNull();
    });

    it('the picker stays usable when the cards fail to load', async () => {
        api.getSpellsByIds.mockRejectedValue(new Error('offline'));
        open(['bolt']);

        expect(
            await screen.findByText(/^characters\.spells\.loadError/)
        ).toBeTruthy();
        expect(screen.getByRole('button')).toBeTruthy();
    });
});
