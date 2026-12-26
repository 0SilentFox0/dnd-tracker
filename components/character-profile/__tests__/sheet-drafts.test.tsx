// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withSheet } from './sheet-fixture';

import '@/lib/test/install-systems';

const h = vi.hoisted(() => ({
    push: vi.fn(),
    saveNotes: vi.fn(async () => true),
    sheetQuery: {
        data: null as unknown,
        isPending: false,
        isError: false,
        error: null,
        refetch: () => {},
    },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: h.push, replace: vi.fn() }),
}));
vi.mock('@/lib/hooks/account', async (orig) => ({
    ...(await orig<object>()),
    useDiceStyle: () => ({ style: {}, saved: null, isLoading: false }),
}));
vi.mock('@/lib/hooks/notifications', () => ({
    useSeenOnOpen: () => new Set<string>(),
    useNotifications: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystemSelection: () => undefined,
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/systems/skilltrees/ui/progression', () => ({
    ProgressionPanel: () => null,
    LevelUpOverlay: () => null,
}));
vi.mock('@/systems/skilltrees/hooks', async (orig) => ({
    ...(await orig<object>()),
    useCharacterProgression: () => ({ view: null }),
    useLevelUpCelebration: () => ({ celebration: null, dismiss: () => {} }),
}));
vi.mock('@/lib/hooks/characters/editor/useCharacterGoals', () => ({
    useCharacterGoals: () => ({ save: vi.fn(), isPending: false }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useCharacterSheet: () => h.sheetQuery,
    useCharacterNotes: () => ({ save: h.saveNotes, isPending: false }),
    useCharacterTokens: () => ({ isPending: false }),
    useSheetRoll: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { CharacterProfile } from '@/components/character-profile';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';

const client = new QueryClient();

const OUT = '/elsewhere';

const page = (characterId = 'ch') => (
    <QueryClientProvider client={client}>
        <ConfirmProvider>
            <a href={OUT}>World</a>
            <CharacterProfile
                campaignId="c"
                characterId={characterId}
                canEdit={false}
                initialTab="story"
            />
        </ConfirmProvider>
    </QueryClientProvider>
);

const go = (tab: 'story' | 'traits') =>
    fireEvent.mouseDown(
        screen.getByRole('tab', { name: `characterProfile.tabs.${tab}` })
    );

const field = (name: string) =>
    screen.queryByRole<HTMLTextAreaElement>('textbox', {
        name: `characterProfile.${name}`,
    });

const type = (button: string, name: string, value: string) => {
    fireEvent.click(
        screen.getByRole('button', { name: `characterProfile.${button}` })
    );
    fireEvent.change(field(name)!, { target: { value } });
};

const leave = () => fireEvent.click(screen.getByText('World'));

const question = () => screen.queryByText('common.confirm.unsavedTitle');

describe('typed text on the hero sheet outlives a change of tab', () => {
    beforeEach(() => {
        h.sheetQuery.data = withSheet({
            viewer: { isDM: false, isOwner: true },
        });
        h.push.mockClear();
        h.saveNotes.mockClear();
        mockMatchMedia(false);
    });

    afterEach(cleanup);

    it.each([
        ['a note', 'notes.edit', 'notes.field'],
        ['a goal', 'goals.add', 'goals.textField'],
    ])('%s', (_, button, name) => {
        render(page());
        type(button, name, 'The door behind the mill');

        go('traits');
        expect(field(name)).toBeNull();

        go('story');
        expect(field(name)).toHaveValue('The door behind the mill');
        expect(field(name)).not.toHaveFocus();
    });

    it.each([
        ['on the tab of the note', false],
        ['on another tab', true],
    ])('leaving the page %s still asks', async (_, away) => {
        render(page());
        type('notes.edit', 'notes.field', 'The door behind the mill');

        if (away) go('traits');

        leave();
        await waitFor(() => expect(question()).toBeInTheDocument());
        expect(h.push).not.toHaveBeenCalled();
    });

    it('a saved note leaves nothing to ask about', async () => {
        render(page());
        type('notes.edit', 'notes.field', 'The door behind the mill');
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', { name: 'common.actions.save' })
            );
        });

        expect(h.saveNotes).toHaveBeenCalledWith('The door behind the mill');
        expect(field('notes.field')).toBeNull();

        go('traits');
        expect(
            window.dispatchEvent(
                new Event('beforeunload', { cancelable: true })
            )
        ).toBe(true);
    });

    it('the sheet of another hero does not get the text', () => {
        const { rerender } = render(page());

        type('notes.edit', 'notes.field', 'The door behind the mill');
        rerender(page('other'));

        expect(field('notes.field')).toBeNull();
    });
});
