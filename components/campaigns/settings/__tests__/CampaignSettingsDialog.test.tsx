// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CampaignSettingsDialog } from '@/components/campaigns/settings/CampaignSettingsDialog';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { deleteCampaign, updateCampaign } from '@/lib/api/campaigns';
import type {
    CampaignSettings,
    CampaignSettingsMeta,
} from '@/types/campaign/campaigns';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/api/campaigns', () => ({
    deleteCampaign: vi.fn(async () => ({ success: true })),
    updateCampaign: vi.fn(async () => ({})),
}));

Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    setPointerCapture: () => {},
    scrollIntoView: () => {},
});

const campaign: CampaignSettings = {
    name: 'Зоря',
    description: null,
    coverImage: null,
    maxLevel: 20,
    allowPlayerEdit: true,
    critChoiceByDm: false,
    acquaintancesEnabled: false,
    mapLibraryEnabled: false,
    status: 'active',
};

const baseMeta: CampaignSettingsMeta = {
    createdFromId: null,
    isTemplate: false,
    canDelete: true,
};

vi.mock('@/components/campaigns/templates/SourceSyncDialog', () => ({
    SourceSyncDialog: ({ open }: { open: boolean }) =>
        open ? <div>sync-dialog-open</div> : null,
}));

const renderDialog = (meta: Partial<CampaignSettingsMeta> = {}) =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <CampaignSettingsDialog
                campaignId="c1"
                campaign={campaign}
                meta={{ ...baseMeta, ...meta }}
                open
                onOpenChange={vi.fn()}
            />
        </QueryClientProvider>
    );

describe('CampaignSettingsDialog: видалення', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('показує небезпечну зону; після підтвердження видаляє кампанію', async () => {
        renderDialog();
        expect(
            screen.getByText('campaigns.settings.danger')
        ).toBeInTheDocument();
        fireEvent.click(
            screen.getByRole('button', { name: 'campaigns.settings.delete' })
        );
        expect(
            await screen.findByText(
                'campaigns.settings.confirmDelete.title {"name":"Зоря"}'
            )
        ).toBeInTheDocument();
        expect(deleteCampaign).not.toHaveBeenCalled();
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.delete' })
        );
        await waitFor(() => expect(deleteCampaign).toHaveBeenCalledWith('c1'));
    });

    it('hides the danger zone from a co-DM', () => {
        renderDialog({ canDelete: false });
        expect(screen.queryByText('campaigns.settings.danger')).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'campaigns.settings.delete' })
        ).toBeNull();
    });

    it('скасування підтвердження не видаляє', async () => {
        renderDialog();
        fireEvent.click(
            screen.getByRole('button', { name: 'campaigns.settings.delete' })
        );
        await screen.findByText(
            'campaigns.settings.confirmDelete.title {"name":"Зоря"}'
        );
        fireEvent.click(
            screen
                .getAllByRole('button', { name: 'common.actions.cancel' })
                .pop() as HTMLElement
        );
        await waitFor(() =>
            expect(
                screen.queryByText(
                    'campaigns.settings.confirmDelete.title {"name":"Зоря"}'
                )
            ).not.toBeInTheDocument()
        );
        expect(deleteCampaign).not.toHaveBeenCalled();
    });
});

describe('CampaignSettingsDialog: оновлення з шаблону', () => {
    afterEach(cleanup);

    it('без createdFromId кнопки немає', () => {
        renderDialog();
        expect(
            screen.queryByRole('button', {
                name: 'campaigns.sourceSync.title.fromTemplate',
            })
        ).toBeNull();
    });

    it('з createdFromId кнопка відкриває діалог синхронізації', () => {
        renderDialog({ createdFromId: 't1' });
        expect(screen.queryByText('sync-dialog-open')).toBeNull();
        fireEvent.click(
            screen.getByRole('button', {
                name: 'campaigns.sourceSync.title.fromTemplate',
            })
        );
        expect(screen.getByText('sync-dialog-open')).toBeTruthy();
    });

    it('збереження не шле createdFromId та isTemplate', async () => {
        renderDialog({ createdFromId: 't1', isTemplate: true });
        fireEvent.change(screen.getByLabelText('campaigns.settings.name'), {
            target: { value: 'Dusk' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );
        await waitFor(() => expect(updateCampaign).toHaveBeenCalled());

        const body = vi.mocked(updateCampaign).mock.calls[0][1] as Record<
            string,
            unknown
        >;

        expect(body).not.toHaveProperty('createdFromId');
        expect(body).not.toHaveProperty('isTemplate');
    });

    it('зберігає налаштовану обкладинку кампанії', async () => {
        renderDialog();
        fireEvent.change(
            screen.getByLabelText('campaigns.settings.coverImage'),
            { target: { value: 'https://example.com/cover.webp' } }
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        await waitFor(() =>
            expect(updateCampaign).toHaveBeenCalledWith(
                'c1',
                expect.objectContaining({
                    coverImage: 'https://example.com/cover.webp',
                })
            )
        );
    });
});

describe('CampaignSettingsDialog: джерела й ліцензії', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('показує credits лише для читання, коли вони є', () => {
        renderDialog({ credits: 'SRD 5.2 by Wizards of the Coast LLC' });
        expect(
            screen.getByText('campaigns.settings.credits')
        ).toBeInTheDocument();
        expect(
            screen.getByText('SRD 5.2 by Wizards of the Coast LLC')
        ).toBeInTheDocument();
    });

    it('без credits розділу немає', () => {
        renderDialog();
        expect(screen.queryByText('campaigns.settings.credits')).toBeNull();
    });
});

describe('CampaignSettingsDialog: ефекти крита', () => {
    afterEach(cleanup);

    it('показує чекбокс вибору ефектів ДМом', () => {
        renderDialog();
        expect(
            screen.getByLabelText('campaigns.settings.critChoiceByDm')
        ).not.toBeChecked();
        expect(
            screen.getByText('campaigns.settings.critChoiceHint')
        ).toBeInTheDocument();
    });
});

describe('CampaignSettingsDialog: знайомства', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('перемикач знайомств іде в payload збереження', async () => {
        renderDialog();

        const toggle = screen.getByLabelText(
            'campaigns.settings.acquaintances'
        );

        expect(toggle).toHaveAttribute('data-state', 'unchecked');

        fireEvent.click(toggle);
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        await waitFor(() =>
            expect(updateCampaign).toHaveBeenCalledWith(
                'c1',
                expect.objectContaining({ acquaintancesEnabled: true })
            )
        );
    });

    it('перемикач бібліотеки карт іде в payload збереження', async () => {
        renderDialog();

        fireEvent.click(screen.getByLabelText('campaigns.settings.mapLibrary'));
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        await waitFor(() =>
            expect(updateCampaign).toHaveBeenCalledWith(
                'c1',
                expect.objectContaining({ mapLibraryEnabled: true })
            )
        );
    });
});
