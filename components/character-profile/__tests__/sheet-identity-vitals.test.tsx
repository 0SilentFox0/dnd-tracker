// @vitest-environment happy-dom

import type { ReactElement } from 'react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture, withSheet } from './sheet-fixture';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const mutateOk = vi.fn(async () => true);

enableRealIntl();
vi.mock('@/systems/d20/hooks/rest/useSpendHitDie', () => ({
    useSpendHitDie: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystemSelection: () => undefined,
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useEditResources: () => ({ mutateOk, isPending: false }),
}));

import { IdentityDraftProvider } from '@/components/character-profile/IdentityDraft';
import { ProfileContext } from '@/components/character-profile/ProfileContext';
import { SheetIdentityPanel } from '@/components/character-profile/sheet/identity/SheetIdentityPanel';
import { SheetHud } from '@/components/character-profile/sheet/SheetHud';
import { SheetLevelCell } from '@/components/character-profile/sheet/SheetLevelCell';
import { SheetVitals } from '@/components/character-profile/sheet/SheetVitals';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { CharacterSheet, SheetRest } from '@/types/characters/sheet';

const rest = (over: Partial<SheetRest>): SheetRest =>
    ({
        hp: { current: 20, max: 30, temp: 5 },
        charges: [],
        hitDice: [],
        inspiration: null,
        xp: null,
        ...over,
    }) as SheetRest;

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

const dmSheet = (isDM: boolean) =>
    withSheet({
        system: 'dnd5e',
        viewer: { isDM, isOwner: !isDM },
        rest: rest({}),
    });

describe('SheetVitals', () => {
    afterEach(() => {
        cleanup();
        mutateOk.mockClear();
    });

    it('damage sends the change, not a computed value', async () => {
        await inProfile(dmSheet(true), <SheetVitals />);

        fireEvent.change(screen.getByLabelText('Amount'), {
            target: { value: '8' },
        });
        fireEvent.click(screen.getByLabelText('− Damage'));

        await waitFor(() =>
            expect(mutateOk).toHaveBeenCalledWith({
                hpChange: { kind: 'damage', amount: 8 },
            })
        );
    });

    it('heal sends the change, default step is 1', async () => {
        await inProfile(dmSheet(true), <SheetVitals />);

        fireEvent.click(screen.getByLabelText('+ Heal'));

        await waitFor(() =>
            expect(mutateOk).toHaveBeenCalledWith({
                hpChange: { kind: 'heal', amount: 1 },
            })
        );
    });

    it('temp opens a dialog and sends the change', async () => {
        await inProfile(dmSheet(true), <SheetVitals />);

        fireEvent.click(screen.getByRole('button', { name: 'Temp' }));
        fireEvent.change(
            await screen.findByLabelText('Amount', {
                selector: '#vitals-amount',
            }),
            {
                target: { value: '9' },
            }
        );
        fireEvent.click(screen.getByText('Apply'));

        await waitFor(() =>
            expect(mutateOk).toHaveBeenCalledWith({
                hpChange: { kind: 'temp', amount: 9 },
            })
        );
    });

    it('Enter in the amount does not submit the hero form around it', async () => {
        await inProfile(dmSheet(true), <SheetVitals />);

        expect(
            fireEvent.keyDown(screen.getByLabelText('Amount'), { key: 'Enter' })
        ).toBe(false);
    });

    it('hp bar exposes values and a temp overlay', async () => {
        await inProfile(dmSheet(false), <SheetVitals />);

        const bar = screen.getByRole('progressbar');

        expect(bar).toHaveAttribute('aria-valuenow', '20');
        expect(bar).toHaveAttribute('aria-valuemax', '30');
    });

    it('the owner gets damage, heal and temp controls', async () => {
        await inProfile(dmSheet(false), <SheetVitals />);

        expect(
            screen.getByLabelText('HP 20 / 30', { selector: 'button' })
        ).toBeInTheDocument();
        expect(screen.getByText('+5 temp')).toBeInTheDocument();
        expect(screen.getByLabelText('− Damage')).toBeInTheDocument();
        expect(screen.getByLabelText('+ Heal')).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'Temp' })
        ).toBeInTheDocument();
    });

    it.each([
        ['wfrp', 0],
        ['d20', 1],
        ['dnd5e', 1],
    ])('%s: temporary hit points are offered %i times', async (system, n) => {
        await inProfile(
            withSheet({
                system,
                viewer: { isDM: true, isOwner: false },
                rest: rest({ hp: { current: 20, max: 30, temp: 0 } }),
            }),
            <SheetVitals />
        );

        expect(screen.queryAllByRole('button', { name: 'Temp' })).toHaveLength(
            n
        );
        expect(screen.getByLabelText('− Damage')).toBeInTheDocument();
    });

    it('a viewer who is neither DM nor owner sees no controls', async () => {
        await inProfile(
            withSheet({
                system: 'dnd5e',
                viewer: { isDM: false, isOwner: false },
                rest: rest({}),
            }),
            <SheetVitals />
        );

        expect(screen.queryByLabelText('− Damage')).toBeNull();
        expect(screen.queryByLabelText('+ Heal')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Temp' })).toBeNull();
    });
});

describe('SheetIdentityPanel', () => {
    afterEach(cleanup);

    it('shows xp bar and inspiration only when present', async () => {
        const withXp = withSheet({
            system: 'dnd5e',
            identity: { ...sheetFixture.identity, level: 2 },
            rest: rest({
                xp: { value: 400, next: 900, levelUp: false },
                inspiration: true,
            }),
        });

        const a = await inProfile(
            withXp,
            <>
                <SheetIdentityPanel />
                <SheetLevelCell
                    level={2}
                    xp={{ value: 400, next: 900, levelUp: false }}
                />
            </>
        );

        expect(screen.getByLabelText('XP 400 / 900')).toBeInTheDocument();
        expect(
            screen.getByRole('progressbar', { name: 'XP 400 / 900' })
        ).toHaveAttribute('aria-valuetext', 'XP 400 / 900 · 500 to next level');
        expect(screen.getByText('Level')).toBeInTheDocument();
        expect(a.container.textContent).toContain('Inspiration');
        cleanup();

        const b = await inProfile(
            withSheet({ system: 'dnd5e', rest: rest({}) }),
            <>
                <SheetIdentityPanel />
                <SheetHud />
            </>
        );

        expect(screen.queryByRole('progressbar', { name: /^XP/ })).toBeNull();
        expect(b.container.textContent).not.toContain('Inspiration');
        expect(sheetFixture.rest).toBeNull();
    });

    it('xp note says ready when a level is available', async () => {
        await inProfile(
            withSheet({
                system: 'dnd5e',
                rest: rest({ xp: { value: 950, next: 900, levelUp: true } }),
            }),
            <SheetHud />
        );

        expect(screen.getByText('Ready to level up')).toBeInTheDocument();
    });

    it('the XP scale follows the drafted level', async () => {
        await inProfile(
            withSheet({
                system: 'dnd5e',
                identity: { ...sheetFixture.identity, level: 2 },
                rest: rest({ xp: { value: 400, next: 900, levelUp: false } }),
            }),
            <IdentityDraftProvider value={{ level: 3 }}>
                <SheetHud />
            </IdentityDraftProvider>
        );

        expect(screen.getByLabelText('XP 400 / 2,700')).toBeInTheDocument();
    });

    it('a system without levels shows neither the level nor the XP scale', async () => {
        await inProfile(
            withSheet({
                system: 'wfrp',
                rest: rest({
                    xp: { value: 999999, next: null, levelUp: false },
                }),
            }),
            <SheetHud />
        );

        expect(screen.queryByText('Level')).toBeNull();
        expect(screen.queryByRole('progressbar', { name: /^XP/ })).toBeNull();
    });
});
