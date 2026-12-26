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
import { SheetIdentityPanel } from '@/components/character-profile/sheet/identity/SheetIdentityPanel';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { CharacterSheet } from '@/types/characters/sheet';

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
        {
            locale: 'en',
            namespaces: [
                'common',
                'characterProfile',
                'rest',
                'wfrpAdvancement',
            ],
        }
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

describe('SheetIdentityPanel hero role', () => {
    afterEach(cleanup);

    const withRole = (role?: { name: string; level: number }) =>
        withSheet({
            system: 'wfrp',
            identity: {
                ...sheetFixture.identity,
                className: '',
                race: 'Human',
                ...(role && { role }),
            },
        });

    it('captions the role with the words of the system, in the chip and in the phone line', async () => {
        await inProfile(
            withRole({ name: 'Wizard', level: 2 }),
            <SheetIdentityPanel />
        );

        const [inLine, inChip] = screen.getAllByText('Wizard 2');

        expect(inLine.closest('p')?.textContent).toBe('Wizard 2·Human');
        expect(inChip.parentElement?.textContent).toBe('CareerWizard 2');
        expect(screen.queryByText('Class')).toBeNull();
    });

    it('a hero without a role shows only the race', async () => {
        await inProfile(withRole(), <SheetIdentityPanel />);

        expect(screen.queryByText('Career')).toBeNull();
        expect(screen.queryByText('Class')).toBeNull();
        expect(screen.getAllByText('Human').length).toBe(2);
    });
});
