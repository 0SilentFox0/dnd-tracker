// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SpellEditForm } from '@/components/spells/form/forms/SpellEditForm';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const mutate = vi.fn();

const spellQuery = vi.hoisted(() => ({
    ok: {
        data: { name: 'Fireball' } as object | undefined,
        isPending: false,
        isError: false,
        error: null as Error | null,
        refetch: vi.fn(),
    },
    current: null as unknown,
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/components/spells/form/forms/SpellFormBody', () => ({
    SpellFormBody: ({ submit }: { submit: { id: string } }) => (
        <form id={submit.id} />
    ),
}));

vi.mock('@/components/campaigns/info/detail/SpellReferenceDetail', () => ({
    SpellReferenceDetail: ({ item }: { item: { name: string } }) => (
        <p>preview-{item.name}</p>
    ),
}));

vi.mock('@/components/content-import/shared/SourceNotes', () => ({
    SourceNotes: () => <p>source-notes</p>,
}));

vi.mock('@/lib/hooks/spells', async (orig) => ({
    ...(await orig<object>()),
    useSpell: () => spellQuery.current ?? spellQuery.ok,
    useSpellGroups: () => ({ data: [] }),
    useUpdateSpell: () => ({ mutate: vi.fn(), isPending: false, error: null }),
    useDeleteSpell: () => ({ mutate, isPending: false, error: null }),
    useSpellIssueText: () => () => '',
}));

vi.mock('@/lib/hooks/spells/useSpellFormState', () => ({
    useSpellFormState: () => ({
        data: { name: 'Fireball' },
        set: vi.fn(),
        dirty: true,
    }),
}));

beforeEach(() => mockMatchMedia(false));
afterEach(() => {
    cleanup();
    spellQuery.current = null;
});

describe('SpellEditForm layout', () => {
    it('a spell that failed to load offers a retry, not an empty form', () => {
        const refetch = vi.fn();

        spellQuery.current = {
            data: undefined,
            isPending: false,
            isError: true,
            error: new Error('offline'),
            refetch,
        };
        renderWithConfirm(<SpellEditForm campaignId="c1" spellId="s1" />);

        expect(document.querySelector('form')).toBeNull();
        expect(document.querySelector('button[type=submit]')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /retry/i }));
        expect(refetch).toHaveBeenCalledOnce();
    });

    it('asks before leaving with unsaved edits', async () => {
        renderWithConfirm(<SpellEditForm campaignId="c1" spellId="s1" />);
        fireEvent.click(
            screen.getByRole('link', { name: 'spellEditor.page.backToView' })
        );

        expect(await screen.findByRole('alertdialog')).toHaveTextContent(
            'common.confirm.unsavedTitle'
        );
    });

    it('renders notes in the aside, submit and delete in the actions bar', async () => {
        renderWithConfirm(<SpellEditForm campaignId="c1" spellId="s1" />);

        expect(document.querySelector('.hud-form-side')).toHaveTextContent(
            'source-notes'
        );
        expect(document.querySelector('.hud-form-side')).toHaveTextContent(
            'common.ui.previewTitle'
        );
        expect(
            document.querySelector('.hud-form-actions button[type=submit]')
        ).toHaveAttribute('form', 'spell-form');
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.delete' })
        );
        fireEvent.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', {
                name: 'common.actions.delete',
            })
        );
        await vi.waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    });
});
