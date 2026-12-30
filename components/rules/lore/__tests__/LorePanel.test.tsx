// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LorePanel } from '../LorePanel';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import { LORE_CHAPTERS_MAX, LORE_TEMPLATES } from '@/lib/constants/campaign/lore';
import type { CampaignLore, CampaignLoreUpdate } from '@/types/campaign/lore';

const api = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn() }));

vi.mock('@/lib/api/campaign-lore', () => ({
    getCampaignLore: api.get,
    saveCampaignLore: api.save,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('@/lib/hooks/world', () => ({
    useRichPageImage: () => ({ upload: vi.fn(), uploading: false }),
}));
vi.mock('@/components/rich-page/LazyRichPageEditor', () => ({
    LazyRichPageEditor: ({
        onChange,
        label,
    }: {
        label: string;
        onChange: (doc: object) => void;
    }) => (
        <button
            type="button"
            onClick={() =>
                onChange({
                    type: 'doc',
                    content: [
                        {
                            type: 'paragraph',
                            content: [{ type: 'text', text: 'written' }],
                        },
                    ],
                })
            }
        >
            {`write ${label}`}
        </button>
    ),
}));

const fresh = (): CampaignLore => ({
    version: 0,
    chapters: LORE_TEMPLATES.map((template) => ({
        id: template,
        template,
        title: '',
        doc: { type: 'doc', content: [] },
    })),
});

beforeEach(() => {
    mockMatchMedia(false);
    window.history.replaceState(null, '', '/');
    api.get.mockReset().mockResolvedValue(fresh());
    api.save.mockReset().mockImplementation(
        async (_id: string, update: CampaignLoreUpdate) => ({
            version: update.expectedVersion + 1,
        })
    );
});

afterEach(cleanup);

let slot: HTMLElement;

const open = async () => {
    slot = document.body.appendChild(document.createElement('div'));

    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const tree = (active: boolean) => (
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <LorePanel
                    campaignId="c1"
                    active={active}
                    statusSlot={slot}
                />
            </ConfirmProvider>
        </QueryClientProvider>
    );

    const view = render(tree(true));

    await screen.findByRole('navigation');

    // leaving the menu item writes at once, without waiting for the autosave
    return { leave: () => view.rerender(tree(false)) };
};

// `hidden`: an open dialog hides the panel behind it from the roles
const rows = () =>
    within(screen.getByRole('navigation', { hidden: true }))
        .getAllByRole('button', { hidden: true })
        .map((el) => el.querySelector('span > span')?.textContent);

const sent = () =>
    (api.save.mock.calls.at(-1)?.[1] as CampaignLoreUpdate).chapters;

const addOwn = async () => {
    fireEvent.keyDown(
        screen.getByRole('button', { name: 'ruleBook.lore.editor.add' }),
        { key: 'Enter' }
    );
    fireEvent.click(
        await screen.findByRole('menuitem', {
            name: 'ruleBook.lore.editor.own',
        })
    );
};

describe('LorePanel', () => {
    it('shows the six ready chapters of a new campaign, titles translated', async () => {
        await open();

        expect(rows()).toEqual(
            LORE_TEMPLATES.map((id) => `ruleBook.lore.templates.${id}`)
        );
        expect(
            screen.getByText('ruleBook.lore.prompts.world')
        ).toBeTruthy();
    });

    it('marks a chapter players do not get', async () => {
        await open();

        const nav = () => screen.getByRole('navigation');

        expect(
            within(nav()).getAllByText('ruleBook.lore.editor.hidden.empty')
        ).toHaveLength(LORE_TEMPLATES.length);

        fireEvent.click(screen.getByRole('button', { name: /^write / }));

        expect(
            within(nav()).getAllByText('ruleBook.lore.editor.hidden.empty')
        ).toHaveLength(LORE_TEMPLATES.length - 1);
    });

    it('keeps the open chapter in the address and in the player link', async () => {
        window.history.replaceState(null, '', '/?chapter=history');

        await open();

        const link = () =>
            screen
                .getByRole('link', { name: 'rules.ruleBook.playerView' })
                .getAttribute('href');

        expect(screen.getByText('ruleBook.lore.prompts.history')).toBeTruthy();
        expect(link()).toBe('/campaigns/c1/rules?view=player#book-lore');

        fireEvent.click(screen.getByRole('button', { name: /^write / }));
        expect(link()).toBe(
            '/campaigns/c1/rules?view=player#book-lore/history'
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: /ruleBook\.lore\.templates\.lands/,
            })
        );
        expect(window.location.search).toBe('?chapter=lands');
    });

    it('saves a new order, with the title left to the reader', async () => {
        const { leave } = await open();

        fireEvent.click(
            screen.getByRole('button', { name: 'ruleBook.lore.editor.down' })
        );
        leave();

        await waitFor(() => expect(api.save).toHaveBeenCalled());
        expect(sent().map((c) => c.id).slice(0, 2)).toEqual([
            'history',
            'world',
        ]);
        expect(sent()[1]?.title).toBe('');
    });

    it('adds chapters up to the limit', async () => {
        await open();

        for (let i = LORE_TEMPLATES.length; i < LORE_CHAPTERS_MAX; i++)
            await addOwn();

        expect(rows()).toHaveLength(LORE_CHAPTERS_MAX);
        expect(
            screen.getByRole('button', { name: 'ruleBook.lore.editor.add' })
        ).toBeDisabled();
    });

    it('deletes an empty chapter at once and asks about a written one', async () => {
        await open();

        fireEvent.click(
            screen.getByRole('button', { name: 'ruleBook.lore.editor.remove' })
        );
        expect(rows()).toHaveLength(LORE_TEMPLATES.length - 1);

        fireEvent.click(screen.getByRole('button', { name: /^write / }));
        fireEvent.click(
            screen.getByRole('button', { name: 'ruleBook.lore.editor.remove' })
        );

        expect(
            await screen.findByText(/ruleBook\.lore\.editor\.removeHint/)
        ).toBeTruthy();
        expect(rows()).toHaveLength(LORE_TEMPLATES.length - 1);
    });

    it('tells in the header that it saves, and saves again on request', async () => {
        api.save.mockRejectedValueOnce(new ApiError('down', 500, '/lore'));

        const { leave } = await open();

        expect(within(slot).getByRole('status').textContent).toBe(
            'ruleBook.lore.editor.autosave {"state":"richPage.draft.saved"}'
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'ruleBook.lore.editor.down' })
        );
        leave();

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'richPage.draft.retry',
            })
        );

        await waitFor(() => expect(api.save).toHaveBeenCalledTimes(2));
    });

    it('stops on a conflict and keeps the local text until a confirmed reload', async () => {
        api.save.mockRejectedValue(new ApiError('stale', 409, '/lore'));

        const { leave } = await open();

        fireEvent.click(
            screen.getByRole('button', { name: 'ruleBook.lore.editor.down' })
        );
        leave();

        const alert = await screen.findByRole('alert');

        expect(alert.parentElement?.className).toContain('sticky');
        expect(rows()[0]).toBe('ruleBook.lore.templates.history');

        fireEvent.click(
            screen.getByRole('button', { name: 'richPage.draft.reload' })
        );

        expect(
            await screen.findByText(/ruleBook\.lore\.editor\.reloadHint/)
        ).toBeTruthy();
        expect(api.save).toHaveBeenCalledTimes(1);
        expect(rows()[0]).toBe('ruleBook.lore.templates.history');
    });
});
