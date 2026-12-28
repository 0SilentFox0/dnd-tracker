// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PartyRestActions } from '../PartyRestActions';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import type { CharacterListItem } from '@/types/characters';

const h = vi.hoisted(() => ({
    payment: 'mana',
    rest: { mutateOk: vi.fn(async () => true), isPending: false },
}));

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignRules: () => ({
        data: {
            outOfCombat: { persistResources: true, xp: false },
            system: { key: 'wfrp' },
            magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment: h.payment },
        },
    }),
}));
vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useRest: () => h.rest,
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => vi.fn(),
}));

const hero = {
    id: 'a',
    name: 'a',
    level: 1,
    resources: { shortRestOpen: true },
} as unknown as CharacterListItem;

const show = () =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <PartyRestActions campaignId="c" characters={[hero]} />
        </QueryClientProvider>
    );

const restButton = () =>
    screen.queryByRole('button', { name: 'rest.party.rest' });

afterEach(() => {
    cleanup();
    h.payment = 'mana';
});

describe('rest of a base without rests of its own', () => {
    it('is offered on mana, with one kind and nothing to close', async () => {
        mockMatchMedia(false);
        show();

        expect(
            screen.queryByRole('button', { name: 'rest.party.closeRest' })
        ).toBeNull();
        fireEvent.click(restButton() as HTMLElement);

        expect(
            await screen.findByText('rest.restDialog.sharedSession')
        ).toBeTruthy();
        expect(screen.queryByText('rest.restDialog.long')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'rest.restDialog.start' })
        );

        expect(h.rest.mutateOk).toHaveBeenCalledWith({
            kind: 'long',
            characterIds: ['a'],
        });
    });

    it('is absent without mana', () => {
        h.payment = 'system';
        show();

        expect(restButton()).toBeNull();
    });
});
