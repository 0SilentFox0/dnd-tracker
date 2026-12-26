// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StatsTab } from '../StatsTab';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { CharacterSheet } from '@/types/characters/sheet';

enableRealIntl();

const settle = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));

vi.mock('@/systems/wfrp/hooks/useSettlePending', () => ({
    useSettlePending: () => ({ mutateOk: settle, isPending: false }),
}));

const mount = (
    viewer: { isDM: boolean; isOwner: boolean },
    pending?: object
) =>
    render(
        <ProfileProvider
            campaignId="c"
            characterId="h"
            canEdit={false}
            sheet={
                {
                    viewer,
                    systemSlot: {
                        key: 'wfrp',
                        data: { characteristics: [], skills: [], pending },
                    },
                } as unknown as CharacterSheet
            }
        >
            <StatsTab section="top" onRoll={() => {}} canRoll={false} />
        </ProfileProvider>
    );

const owner = { isDM: false, isOwner: true };

const apply = () => screen.queryByRole('button', { name: 'Застосувати' });

describe('the settle queue of the stats tab', () => {
    afterEach(cleanup);

    it('is shown to the owner with an apply button', () => {
        mount(owner, {
            corruption: -2,
            ailments: [{ kind: 'festering', op: 'inflict' }],
        });

        expect(screen.getByText('Порча -2')).toBeTruthy();
        expect(screen.getByText(/Накласти: гнійна рана/)).toBeTruthy();

        fireEvent.click(apply()!);

        expect(settle).toHaveBeenCalledTimes(1);
    });

    it('needs no corruption block: ailments alone are settled too', () => {
        mount(owner, { ailments: [{ kind: 'disease', op: 'cure' }] });

        expect(screen.getByText(/Зняти: хвороба/)).toBeTruthy();
        expect(apply()).not.toBeNull();
    });

    it('is hidden from an outside viewer and when nothing is pending', () => {
        mount({ isDM: false, isOwner: false }, { corruption: 1 });
        expect(apply()).toBeNull();
        cleanup();
        mount(owner);
        expect(apply()).toBeNull();
    });
});
