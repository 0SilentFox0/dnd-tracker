// @vitest-environment happy-dom
import { useState } from 'react';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const chunk = vi.hoisted(() => ({ broken: true }));

vi.mock('../RecipeGallery', () => {
    const Gallery = ({ open }: { open: boolean }) =>
        open ? <p>gallery</p> : null;

    return {
        get RecipeGallery() {
            if (chunk.broken) throw new Error('Failed to load chunk');

            return Gallery;
        },
    };
});

// The App Router build swaps `next/dynamic` for this module: here a failure is thrown, the other one shows `loading` for good
vi.mock('next/dynamic', async () => {
    const { default: appDynamic } =
        await import('next/dist/shared/lib/app-dynamic');

    return { default: appDynamic };
});

import { LazyRecipeGallery } from '../LazyRecipeGallery';

function Form() {
    const [open, setOpen] = useState(false);

    return (
        <>
            <input aria-label="name" />
            <button onClick={() => setOpen(true)}>recipes</button>
            <LazyRecipeGallery
                scope="ability"
                open={open}
                onOpenChange={setOpen}
                onPick={() => {}}
            />
        </>
    );
}

const findRetry = () =>
    screen.findByRole('button', { name: 'common.states.retry' });

afterEach(cleanup);

it('a chunk that does not load leaves the form with its text and can be tried again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<Form />);

    const name = screen.getByLabelText('name');

    fireEvent.change(name, { target: { value: 'typed' } });
    fireEvent.click(screen.getByText('recipes'));

    fireEvent.click(await findRetry());
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());

    const retry = await findRetry();

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByLabelText('name')).toBe(name);
    expect(name).toHaveValue('typed');

    chunk.broken = false;
    fireEvent.click(retry);
    expect(await screen.findByText('gallery')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
});
