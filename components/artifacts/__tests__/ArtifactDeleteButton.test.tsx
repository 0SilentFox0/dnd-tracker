// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const del = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/artifacts', () => ({
    useDeleteArtifact: () => ({ mutateAsync: del, isPending: false }),
}));

import { ArtifactDeleteButton } from '@/components/artifacts/ArtifactDeleteButton';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const run = async (outcome: 'ok' | 'fail') => {
    del.mockImplementation(() =>
        outcome === 'ok' ? Promise.resolve() : Promise.reject(new Error('x'))
    );

    const onLeavingChange = vi.fn();

    renderWithConfirm(
        <ArtifactDeleteButton
            campaignId="c1"
            artifactId="a1"
            onLeavingChange={onLeavingChange}
        />
    );

    fireEvent.click(screen.getByTitle('artifacts.card.deleteTitle'));
    fireEvent.click(
        await screen.findByRole('button', { name: 'common.actions.delete' })
    );

    return onLeavingChange;
};

describe('ArtifactDeleteButton', () => {
    afterEach(cleanup);

    it('reports leaving once the delete is confirmed', async () => {
        const onLeavingChange = await run('ok');

        await waitFor(() => expect(onLeavingChange).toHaveBeenCalledWith(true));
        expect(onLeavingChange).not.toHaveBeenCalledWith(false);
    });

    it('restores the card when the delete fails', async () => {
        const onLeavingChange = await run('fail');

        await waitFor(() => expect(onLeavingChange).toHaveBeenLastCalledWith(false));
    });
});
