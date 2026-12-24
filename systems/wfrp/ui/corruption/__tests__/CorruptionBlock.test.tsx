// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { CorruptionBlock } from '../CorruptionBlock';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { CharacterSheet } from '@/types/characters';

enableRealIntl();

const settle = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => vi.fn(),
}));
vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignRules: () => ({ data: {} }),
}));
vi.mock('@/systems/wfrp/hooks/corruption', async (orig) => ({
    ...(await orig<object>()),
    useGrantCorruption: () => ({ mutateOk: vi.fn(), isPending: false }),
    useUndoCorruption: () => ({ mutateOk: vi.fn(), isPending: false }),
}));
vi.mock('@/systems/wfrp/hooks/useSettlePending', () => ({
    useSettlePending: () => ({ mutateOk: settle, isPending: false }),
}));

type Corruption = {
    points: number;
    threshold: number;
    mutations: unknown[];
    soulLost?: string;
};

const mount = (
    corruption: Corruption | undefined,
    isDM = false,
    wfrp = true,
    pending = false,
    queue?: unknown
) =>
    render(
        <ProfileProvider
            campaignId="c"
            characterId="h"
            canEdit={false}
            sheet={
                {
                    identity: { name: 'Герой' },
                    viewer: { isDM, isOwner: !isDM },
                    review: { pending },
                    ...(wfrp && {
                        systemSlot: {
                            key: 'wfrp',
                            data: { corruption, pending: queue },
                        },
                    }),
                } as unknown as CharacterSheet
            }
        >
            <CorruptionBlock />
        </ProfileProvider>
    );

const mutation = (text: unknown, effects: unknown[]) => ({
    id: 'm',
    at: 'x',
    kind: 'physical',
    roll: 3,
    text,
    effects,
});

describe('CorruptionBlock', () => {
    afterEach(cleanup);

    it('shows the lost soul', () => {
        mount({ points: 3, threshold: 6, mutations: [], soulLost: 'mental' });

        expect(screen.getByRole('status').textContent).toContain('Герой');
    });

    it('owner sees points and threshold without the grant button', () => {
        mount({ points: 3, threshold: 6, mutations: [] });

        expect(screen.getByText(/Пункти порчі: 3 \/ поріг 6/)).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: 'Нарахувати порчу' })
        ).toBeNull();
        expect(screen.queryByText('Понад поріг')).toBeNull();
        expect(screen.getByText('Мутацій немає')).toBeTruthy();
    });

    it('flags points over the threshold', () => {
        mount({ points: 7, threshold: 6, mutations: [] });

        expect(screen.getByText('Понад поріг')).toBeTruthy();
    });

    it('translates a default mutation text and shows its effect', () => {
        mount({
            points: 7,
            threshold: 6,
            mutations: [
                mutation({ message: 'wfrpCorruption.mutations.physical.3' }, [
                    { type: 'move', amount: -1 },
                ]),
            ],
        });

        expect(screen.getByText(/Ступні зрослися в копита/)).toBeTruthy();
        expect(screen.getByText('Рух -1')).toBeTruthy();
    });

    it('shows a plain string text and a characteristic effect', () => {
        mount({
            points: 7,
            threshold: 6,
            mutations: [
                mutation('Whispers', [
                    { type: 'characteristic', key: 'wp', amount: -5 },
                ]),
            ],
        });

        expect(screen.getByText(/Whispers/)).toBeTruthy();
        expect(screen.getByText('Вл -5')).toBeTruthy();
    });

    it('the DM sees the grant button', () => {
        mount({ points: 0, threshold: 6, mutations: [] }, true);

        expect(
            screen.getByRole('button', { name: 'Нарахувати порчу' })
        ).toBeTruthy();
    });

    it('hides the grant button for a pending hero', () => {
        mount({ points: 0, threshold: 6, mutations: [] }, true, true, true);

        expect(
            screen.queryByRole('button', { name: 'Нарахувати порчу' })
        ).toBeNull();
    });

    it('renders nothing without the wfrp block', () => {
        const { container } = mount(undefined, false, false);

        expect(container.textContent).toBe('');
    });

    it('shows the battle queue with an apply button for the owner', () => {
        mount({ points: 1, threshold: 6, mutations: [] }, false, true, false, {
            corruption: -2,
            ailments: [{ kind: 'festering', op: 'inflict' }],
        });

        expect(screen.getByText('Порча -2')).toBeTruthy();
        expect(screen.getByText(/Накласти: гнійна рана/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }));

        expect(settle).toHaveBeenCalledTimes(1);
    });

    it('hides the queue block when nothing is pending', () => {
        mount({ points: 1, threshold: 6, mutations: [] });

        expect(
            screen.queryByRole('button', { name: 'Застосувати' })
        ).toBeNull();
    });
});
