// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('@/lib/hooks/common', () => ({
    useConfirm: () => vi.fn(),
    useNavigateFresh: () => vi.fn(),
    useFormGuard: vi.fn(),
    useUnsavedChangesGuard: vi.fn(),
    useNotify: () => vi.fn(),
}));
vi.mock('../../useBattles', () => ({
    useCreateBattle: () => ({ mutate: h.create, isPending: false }),
    useUpdateBattle: () => ({ mutate: h.update, isPending: false }),
    useDeleteBattle: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useBattleForm } from '../useBattleForm';

import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import type { BattlePreparationParticipant } from '@/types/battle';

const participants = [
    { id: 'u1', type: 'unit', side: 'enemy', quantity: 1 },
] as unknown as BattlePreparationParticipant[];

const formData = { name: 'B', description: '', turnTimerSeconds: null };

function submit(params: Partial<Parameters<typeof useBattleForm>[0]>) {
    const { result } = renderHook(() =>
        useBattleForm({
            campaignId: 'c',
            formData,
            participants,
            map: DEFAULT_BATTLE_MAP,
            ...params,
        })
    );

    result.current.actions.submit({ preventDefault: vi.fn() } as never);
}

describe('useBattleForm library map payload', () => {
    beforeEach(() => vi.clearAllMocks());

    it('sends mapId and no map when a library map is chosen', () => {
        submit({ library: { mapId: 'm1', isLinked: false } });

        const body = h.create.mock.calls[0][0];

        expect(body.mapId).toBe('m1');
        expect('map' in body).toBe(false);
    });

    it('sends startZones beside mapId for a library map, never a map', () => {
        const startZones = { ally: [{ x: 0, y: 0, w: 2, h: 2 }], enemy: [] };

        submit({ startZones, library: { mapId: 'm1', isLinked: false } });

        const body = h.create.mock.calls[0][0];

        expect(body.mapId).toBe('m1');
        expect(body.startZones).toBe(startZones);
        expect('map' in body).toBe(false);
    });

    it('sends map and no mapId without a library map', () => {
        submit({ library: { mapId: null, isLinked: false } });

        const body = h.create.mock.calls[0][0];

        expect(body.map).toBe(DEFAULT_BATTLE_MAP);
        expect('mapId' in body).toBe(false);
    });

    it('sends only startZones when editing a linked battle (null clears them)', () => {
        const startZones = { ally: [], enemy: [{ x: 1, y: 1, w: 1, h: 1 }] };

        submit({
            battleId: 'b1',
            startZones,
            library: { mapId: 'm1', isLinked: true },
        });

        const body = h.update.mock.calls[0][0];

        expect('map' in body).toBe(false);
        expect('mapId' in body).toBe(false);
        expect(body.startZones).toBe(startZones);

        submit({ battleId: 'b1', library: { mapId: 'm1', isLinked: true } });

        expect(h.update.mock.calls[1][0].startZones).toBeNull();
    });

    it('sends mapId null when a linked battle switches to its own map', () => {
        const startZones = { ally: [{ x: 0, y: 0, w: 1, h: 1 }], enemy: [] };

        submit({
            battleId: 'b1',
            startZones,
            library: { mapId: null, isLinked: false, unlink: true },
        });

        const body = h.update.mock.calls[0][0];

        expect(body.mapId).toBeNull();
        expect(body.startZones).toBe(startZones);
        expect('map' in body).toBe(false);
    });
});
