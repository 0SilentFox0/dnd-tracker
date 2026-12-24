// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MusicDialogs } from '../MusicDialogs';

import { makeT } from '@/lib/i18n/test/mock-t';

vi.mock('next-intl', async (orig) => ({
    ...(await orig<object>()),
    useTranslations: (namespace?: string) => makeT(namespace),
}));

afterEach(cleanup);

const create = vi.fn(async () => true);

const rename = vi.fn(async () => true);

const close = vi.fn();

const show = (target: { id: string | null; name: string } | null) =>
    render(
        <MusicDialogs
            page={
                {
                    library: { tracks: [], isBusy: false, update: vi.fn(), addYoutube: vi.fn() },
                    collections: { actions: { create, rename } },
                } as unknown as Parameters<typeof MusicDialogs>[0]['page']
            }
            youtube={{ open: false, setOpen: vi.fn() }}
            track={{ editing: null, close: vi.fn() }}
            playlist={{ target, close }}
        />
    );

const submit = (name: string) => {
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: name } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
};

describe('MusicDialogs', () => {
    it('opens nothing without a target', () => {
        show(null);

        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('creates a playlist without an id and closes', async () => {
        show({ id: null, name: '' });
        submit('Boss');

        await waitFor(() => expect(close).toHaveBeenCalled());
        expect(create).toHaveBeenCalledWith('Boss');
        expect(rename).not.toHaveBeenCalled();
    });

    it('renames a playlist with an id', async () => {
        show({ id: 'p1', name: 'Boss' });
        submit('Final boss');

        await waitFor(() => expect(rename).toHaveBeenCalledWith('p1', 'Final boss'));
    });
});
