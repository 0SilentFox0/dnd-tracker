// @vitest-environment happy-dom
import type { ReactElement } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ItemDialog } from '@/components/character-profile/stash/ItemDialog';
import { MoneyDialog } from '@/components/character-profile/stash/MoneyDialog';
import { LinkDialog } from '@/components/soundboard/library/LinkDialog';
import { CreateSpellGroupDialog } from '@/components/spells/dialogs/CreateSpellGroupDialog';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { UnitGroupDialog } from '@/components/units/list/UnitGroupDialog';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { UnitRaceGroup } from '@/lib/utils/units/group-units';

const api = vi.hoisted(() => {
    const state = { answer: () => {} };

    const send = () =>
        new Promise((resolve) => {
            state.answer = () => resolve({ id: 'g', rejected: null });
        });

    return { state, send };
});

enableRealIntl();
vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({ campaignId: 'c', characterId: 'h' }),
}));
vi.mock('@/lib/hooks/characters/inventory/useStash', () => ({
    useStashAction: () => ({ mutateAsync: api.send, isPending: false }),
}));
vi.mock('@/lib/hooks/soundboard', () => ({
    useImportSoundLink: () => ({ mutateAsync: api.send, isPending: false }),
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useUpdateCampaignRules: () => ({ mutateAsync: api.send, isPending: false }),
}));
vi.mock('@/lib/hooks/units', () => ({ useGroupLabel: () => () => 'Orcs' }));
vi.mock('@/lib/hooks/spells', () => ({
    useCreateSpellGroup: () => ({
        mutate: (_: string, options: { onSuccess(v: unknown): void }) =>
            void api.send().then(options.onSuccess),
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/common/confirm/useConfirm', () => ({
    useConfirm: () => vi.fn(),
}));

beforeEach(() => mockMatchMedia(false));
afterEach(cleanup);

const answer = () => act(async () => api.state.answer());

const render = (ui: ReactElement) =>
    renderWithIntl(ui, {
        locale: 'en',
        namespaces: [
            'common',
            'validation',
            'inventory',
            'soundboard',
            'spells',
            'units',
        ],
    });

const type = (label: RegExp | string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

const press = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

describe('an answer that arrives after its dialog was closed', () => {
    it.each([
        [
            'item',
            (close: () => void) => (
                <ItemDialog item={null} open onOpenChange={close} />
            ),
            () => {
                type(/^Name/, 'Rope');
                press('Save');
            },
        ],
        [
            'money',
            (close: () => void) => (
                <MoneyDialog
                    mode="gain"
                    purse={{ gp: 5, sp: 3, cp: 1 }}
                    open
                    onOpenChange={close}
                />
            ),
            () => press('Confirm'),
        ],
        [
            'link',
            (close: () => void) => <LinkDialog open onClose={close} />,
            () => {
                type('Audio URL', 'https://example.com/a.mp3');
                press('Import');
            },
        ],
        [
            'unit group',
            (close: () => void) => (
                <UnitGroupDialog
                    campaignId="c"
                    group={{ key: 'orc' } as UnitRaceGroup}
                    onClose={close}
                />
            ),
            () => press('Save'),
        ],
    ])('does not close the next one: %s', async (_, dialog, send) => {
        const close = vi.fn();

        const { unmount } = await render(dialog(close));

        send();
        unmount();
        await answer();

        expect(close).not.toHaveBeenCalled();
    });

    it('keeps what was typed into a reopened spell group dialog', async () => {
        await render(<CreateSpellGroupDialog campaignId="c" />);

        press('+ Create spell group');
        type(/name/i, 'Fire');
        press('Create group');
        fireEvent.keyDown(document.activeElement ?? document.body, {
            key: 'Escape',
        });
        press('+ Create spell group');
        type(/name/i, 'Ice');
        await answer();

        expect(screen.getByLabelText(/name/i)).toHaveProperty('value', 'Ice');
    });
});
