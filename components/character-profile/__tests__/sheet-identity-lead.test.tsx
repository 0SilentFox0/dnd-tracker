// @vitest-environment happy-dom

import type { ReactElement } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture, withSheet } from './sheet-fixture';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();
vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystemSelection: () => undefined,
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
}));

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import { SheetIdentityPanel } from '@/components/character-profile/sheet/SheetIdentityPanel';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { CharacterSheet } from '@/types/characters';

const inProfile = (sheet: CharacterSheet, ui: ReactElement) =>
    renderWithIntl(
        <ConfirmProvider>
            <ProfileContext.Provider
                value={{
                    campaignId: 'c',
                    characterId: 'ch',
                    sheet,
                    canEdit: false,
                }}
            >
                {ui}
            </ProfileContext.Provider>
        </ConfirmProvider>,
        { locale: 'en', namespaces: ['common', 'characterProfile', 'rest'] }
    );

const sheetWithBio = (biography: string) =>
    withSheet({
        system: 'dnd5e',
        story: { ...sheetFixture.story, biography },
    });

describe('SheetIdentityPanel description', () => {
    afterEach(cleanup);

    it('renders actions in the header and they submit the form', async () => {
        const onSubmit = vi.fn((e: { preventDefault: () => void }) =>
            e.preventDefault()
        );

        await inProfile(
            sheetWithBio('Short bio'),
            <form id="profile-edit" onSubmit={onSubmit}>
                <SheetIdentityPanel
                    actions={
                        <button type="submit" form="profile-edit">
                            Save
                        </button>
                    }
                />
            </form>
        );

        const bar = screen.getByTestId('sheet-actions');

        expect(bar.className).toContain('sticky');
        expect(bar.closest('.grid')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(onSubmit).toHaveBeenCalledTimes(1);
    });
});
