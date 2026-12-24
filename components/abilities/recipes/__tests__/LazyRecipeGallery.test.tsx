// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const chunk = vi.hoisted(() => {
    let arrive = () => {};

    const loaded = new Promise<void>((resolve) => {
        arrive = resolve;
    });

    return { loaded, arrive: () => arrive() };
});

vi.mock('../RecipeGallery', async () => {
    await chunk.loaded;

    return {
        RecipeGallery: ({ open }: { open: boolean }) => (
            <p>{open ? 'gallery open' : 'gallery closing'}</p>
        ),
    };
});

import { LazyRecipeGallery } from '../LazyRecipeGallery';

const gallery = (open: boolean) => (
    <LazyRecipeGallery
        scope="ability"
        open={open}
        onOpenChange={() => {}}
        onPick={() => {}}
    />
);

afterEach(cleanup);

it('loads on the first opening with a visible wait, stays mounted for the closing animation', async () => {
    const { rerender } = render(gallery(false));

    expect(screen.queryByRole('status')).toBeNull();

    rerender(gallery(true));
    expect(screen.getByRole('status')).toBeInTheDocument();

    chunk.arrive();
    expect(await screen.findByText('gallery open')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();

    rerender(gallery(false));
    expect(screen.getByText('gallery closing')).toBeInTheDocument();
});
