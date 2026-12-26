// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ guard: vi.fn(), saved: false }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('@/lib/hooks/common', () => ({
    useConfirm: () => vi.fn(),
    useNavigateFresh: () => vi.fn(),
    useNotify: () => vi.fn(),
    useUnsavedChangesGuard: h.guard,
    useFormGuard: (dirty: boolean, saved: boolean) => h.guard(dirty && !saved),
}));
vi.mock('../../useBattles', () => ({
    useCreateBattle: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateBattle: () => ({
        mutate: vi.fn(),
        isPending: false,
        isSuccess: h.saved,
    }),
    useDeleteBattle: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useBattleForm } from '../useBattleForm';

import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';

type Params = Parameters<typeof useBattleForm>[0];

const base: Params = {
    campaignId: 'c',
    battleId: 'b1',
    formData: { name: 'B', description: '', turnTimerSeconds: null },
    participants: [],
    map: DEFAULT_BATTLE_MAP,
    startZones: undefined,
    library: { mapId: null, isLinked: false },
};

const asks = () => h.guard.mock.lastCall?.[0];

function mount() {
    return renderHook((params: Params) => useBattleForm(params), {
        initialProps: base,
    });
}

describe('useBattleForm leave guard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.saved = false;
    });

    it('asks nothing while nothing differs from what was opened', () => {
        const view = mount();

        view.rerender({
            ...base,
            formData: { ...base.formData },
            participants: [],
            map: { ...DEFAULT_BATTLE_MAP },
        });

        expect(asks()).toBe(false);
    });

    it.each<[string, Partial<Params>]>([
        ['the name', { formData: { ...base.formData, name: 'C' } }],
        [
            'the roster',
            {
                participants: [
                    { id: 'u1', type: 'unit', side: 'enemy' },
                ] as Params['participants'],
            },
        ],
        ['the map', { map: { ...DEFAULT_BATTLE_MAP, cols: 3 } }],
        ['the library map', { library: { mapId: 'm1', isLinked: false } }],
    ])('asks after a change of %s, and not once it is undone', (_, change) => {
        const view = mount();

        view.rerender({ ...base, ...change });
        expect(asks()).toBe(true);

        view.rerender(base);
        expect(asks()).toBe(false);
    });

    it('asks nothing after the save', () => {
        const view = mount();

        h.saved = true;
        view.rerender({
            ...base,
            formData: { ...base.formData, name: 'C' },
        });

        expect(asks()).toBe(false);
    });
});
