// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SpellCreateForm } from '@/components/spells/form/forms/SpellCreateForm';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const create = vi.hoisted(() => ({
    mutate: vi.fn(),
    isPending: false,
    isSuccess: false,
    error: null,
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/spells/form/forms/SpellFormBody', () => ({
    SpellFormBody: ({
        submit,
    }: {
        submit: { id: string; onSubmit: (e: React.FormEvent) => void };
    }) => <form id={submit.id} aria-label="body" onSubmit={submit.onSubmit} />,
}));
vi.mock('@/components/spells/form/preview/SpellFormPreview', () => ({
    SpellFormPreview: () => null,
}));
vi.mock('@/lib/utils/spells/model/form', () => ({
    formToPayload: (data: unknown) => data,
    spellFormIssue: () => null,
}));
vi.mock('@/lib/hooks/spells', () => ({
    useCreateSpell: () => create,
    useSpellGroups: () => ({ data: [] }),
    useSpellIssueText: () => () => '',
}));
vi.mock('@/lib/hooks/spells/useSpellFormState', () => ({
    useSpellFormState: () => ({ data: {}, set: vi.fn(), dirty: true }),
}));

beforeEach(() => mockMatchMedia(false));
afterEach(() => {
    cleanup();
    create.isSuccess = false;
});

const leaving = () => {
    const event = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(event);

    return event.defaultPrevented;
};

describe('SpellCreateForm', () => {
    it('warns about a reload while the spell is not saved', () => {
        renderWithConfirm(<SpellCreateForm campaignId="c1" />);

        expect(leaving()).toBe(true);
        fireEvent.submit(screen.getByRole('form'));
        expect(create.mutate).toHaveBeenCalledOnce();
    });

    it('a created spell cannot be created again while the list opens', () => {
        create.isSuccess = true;
        create.mutate.mockClear();
        renderWithConfirm(<SpellCreateForm campaignId="c1" />);

        expect(document.querySelector('button[type=submit]')).toBeDisabled();
        fireEvent.submit(screen.getByRole('form'));
        expect(create.mutate).not.toHaveBeenCalled();
        expect(leaving()).toBe(false);
    });
});
