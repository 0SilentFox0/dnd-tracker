// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InviteCodeDisplay } from '@/components/campaigns/settings/InviteCodeDisplay';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const rotate = vi.hoisted(() => vi.fn(async () => ({ inviteCode: 'NEW234' })));

vi.mock('@/lib/hooks/campaigns', () => ({
    useRotateInviteCode: () => ({ isPending: false, mutateAsync: rotate }),
}));

const writeText = vi.fn(async () => undefined);

Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('InviteCodeDisplay', () => {
    it('copies the code', async () => {
        renderWithConfirm(<InviteCodeDisplay campaignId="c1" inviteCode="AB3K9Z" />);

        fireEvent.click(screen.getByLabelText('campaigns.settings.copyCode'));

        await waitFor(() => expect(writeText).toHaveBeenCalledWith('AB3K9Z'));
    });

    it('copies the join link', async () => {
        renderWithConfirm(<InviteCodeDisplay campaignId="c1" inviteCode="AB3K9Z" />);

        fireEvent.click(screen.getByLabelText('campaigns.settings.copyLink'));

        await waitFor(() =>
            expect(writeText).toHaveBeenCalledWith(
                `${window.location.origin}/join/AB3K9Z`
            )
        );
    });

    it('rotates the code only after the confirmation', async () => {
        renderWithConfirm(<InviteCodeDisplay campaignId="c1" inviteCode="AB3K9Z" />);

        fireEvent.click(screen.getByLabelText('campaigns.settings.newCode'));

        const accept = await screen.findByRole('button', {
            name: 'campaigns.settings.confirmNewCode.confirm',
        });

        expect(rotate).not.toHaveBeenCalled();

        fireEvent.click(accept);

        await waitFor(() => expect(rotate).toHaveBeenCalledOnce());
    });
});
