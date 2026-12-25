// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CampaignSettingsDialog } from '@/components/campaigns/settings/CampaignSettingsDialog';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { deleteCampaign, updateCampaign } from '@/lib/api/campaigns';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/api/campaigns', () => ({
    deleteCampaign: vi.fn(async () => ({ success: true })),
    updateCampaign: vi.fn(async () => ({})),
}));

const s = (key: string) => `campaigns.settings.${key}`;

const renderDialog = () => {
    const onOpenChange = vi.fn();

    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <CampaignSettingsDialog
                campaignId="c1"
                campaign={{
                    name: 'Dawn',
                    description: 'About',
                    coverImage: 'https://example.com/a.webp',
                    maxLevel: 20,
                    allowPlayerEdit: true,
                    critChoiceByDm: false,
                    acquaintancesEnabled: false,
                    mapLibraryEnabled: false,
                    status: 'active',
                }}
                meta={{ createdFromId: null, isTemplate: false, canDelete: true }}
                open
                onOpenChange={onOpenChange}
            />
        </QueryClientProvider>
    );

    return onOpenChange;
};

const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

const save = () => screen.getByRole('button', { name: 'common.actions.save' });

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('CampaignSettingsDialog save', () => {
    it('sends the changed fields, trimmed, and closes', async () => {
        const onOpenChange = renderDialog();

        type(s('name'), '  Dusk ');
        type(s('descriptionLabel'), '   ');
        type(s('maxLevel'), '');
        fireEvent.click(
            screen.getByRole('button', { name: s('useDefaultCover') })
        );
        for (const label of ['allowPlayerEdit', 'critChoiceByDm', 'active'])
            fireEvent.click(screen.getByLabelText(s(label)));
        fireEvent.click(save());

        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(updateCampaign).toHaveBeenCalledWith('c1', {
            name: 'Dusk',
            description: null,
            coverImage: null,
            maxLevel: 1,
            allowPlayerEdit: false,
            critChoiceByDm: true,
            status: 'archived',
        });
    });

    it('leaves the other fields to whoever changed them meanwhile', async () => {
        const onOpenChange = renderDialog();

        type(s('name'), 'Dusk');
        fireEvent.click(save());

        await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
        expect(updateCampaign).toHaveBeenCalledWith('c1', { name: 'Dusk' });
    });

    it('closes an untouched form without a request', () => {
        const onOpenChange = renderDialog();

        fireEvent.click(save());

        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(updateCampaign).not.toHaveBeenCalled();
    });

    it('needs a name', () => {
        renderDialog();
        type(s('name'), '  ');

        expect(save()).toBeDisabled();
    });

    it('shows why a save failed, then drops the message', async () => {
        const onOpenChange = renderDialog();

        type(s('name'), 'Dusk');
        vi.mocked(updateCampaign).mockRejectedValueOnce(new Error('Too long'));
        fireEvent.click(save());
        expect(await screen.findByRole('alert')).toHaveTextContent('Too long');
        expect(onOpenChange).not.toHaveBeenCalled();

        vi.mocked(updateCampaign).mockRejectedValueOnce('odd');
        fireEvent.click(save());
        await waitFor(() =>
            expect(screen.getByRole('alert')).toHaveTextContent(
                'common.form.saveFailed'
            )
        );
    });

    it('shows why a removal failed', async () => {
        renderDialog();
        vi.mocked(deleteCampaign).mockRejectedValueOnce('odd');
        fireEvent.click(screen.getByRole('button', { name: s('delete') }));
        fireEvent.click(
            await screen.findByRole('button', { name: 'common.actions.delete' })
        );

        expect(await screen.findByRole('alert')).toHaveTextContent(
            s('deleteFailed')
        );
    });
});
