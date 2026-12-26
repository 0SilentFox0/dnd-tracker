// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    useRest,
    useSheetRoll,
    useSlotToggle,
    useUtilityCast,
} from '../useOutOfCombat';

import {
    castUtilitySpell,
    patchResources,
    postRest,
    postSheetRoll,
} from '@/lib/api/characters';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import {
    ConfirmContext,
    type ConfirmOptions,
} from '@/lib/hooks/common/confirm/context';
import type { CharacterSheet } from '@/types/characters/sheet';
import type { SheetRollBody } from '@/types/characters/sheet-rolls';

vi.mock('@/lib/api/characters', () => ({
    castUtilitySpell: vi.fn(),
    patchResources: vi.fn(),
    postRest: vi.fn(),
    postSheetRoll: vi.fn(),
}));

const SHEET = characterKeys.sheet('c', 'h');

const SUMMARY = characterKeys.sheetSummary('c', 'h');

const LISTS = characterKeys.lists('c');

const LOG = characterKeys.log('c', 'h');

const STASH = characterKeys.stash('c', 'h');

const setup = <T,>(use: () => T) => {
    const client = new QueryClient();

    const invalidated = vi.spyOn(client, 'invalidateQueries');

    const notices: ReactNode[] = [];

    const confirm = async ({ description }: ConfirmOptions) => {
        notices.push(description);

        return true;
    };

    const { result } = renderHook(use, {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                <ConfirmContext.Provider value={confirm}>
                    {children}
                </ConfirmContext.Provider>
            </QueryClientProvider>
        ),
    });

    return {
        client,
        result,
        notices,
        keys: () => invalidated.mock.calls.map(([f]) => f?.queryKey),
    };
};

beforeEach(() => {
    vi.resetAllMocks();
});

describe('useRest', () => {
    it('refreshes the sheets, lists and logs of the party and moves the clock', async () => {
        vi.mocked(postRest).mockResolvedValue({ gameMinutes: 480 } as never);

        const { result, client, keys } = setup(() => useRest('c'));

        await act(() => result.current.mutateOk({} as never));

        expect(keys()).toEqual([
            characterKeys.sheet('c'),
            LISTS,
            characterKeys.logs('c'),
            characterKeys.stashes('c'),
        ]);
        expect(client.getQueryData(campaignKeys.clock('c'))).toEqual({
            gameMinutes: 480,
        });
    });

    it('a failure is told and changes nothing', async () => {
        vi.mocked(postRest).mockRejectedValue(new Error('boom'));

        const { result, client, notices, keys } = setup(() => useRest('c'));

        await act(() => result.current.mutateOk({} as never));

        expect(notices).toEqual(['rest.errors.restFailed']);
        expect(keys()).toEqual([]);
        expect(client.getQueryData(campaignKeys.clock('c'))).toBeUndefined();
    });
});

describe('useSheetRoll', () => {
    it.each([
        ['a plain roll', {}, [LOG]],
        ['inspiration not spent', { useInspiration: false }, [LOG]],
        ['inspiration spent', { useInspiration: true }, [SHEET, LISTS, LOG, STASH]],
        [
            'an extra of the system',
            { extra: { fortune: 1 } },
            [SHEET, LISTS, LOG, STASH],
        ],
    ])('%s', async (_, body, expected) => {
        vi.mocked(postSheetRoll).mockResolvedValue({} as never);

        const { result, keys } = setup(() => useSheetRoll('c', 'h'));

        await act(() =>
            result.current.mutateOk(body as unknown as SheetRollBody)
        );

        expect(keys()).toEqual(expected);
    });
});

describe('useUtilityCast', () => {
    const cast = async (log: object) => {
        vi.mocked(castUtilitySpell).mockResolvedValue({ log } as never);

        const { result, notices } = setup(() => useUtilityCast('c', 'h'));

        await act(() => result.current.cast({} as never));

        return notices;
    };

    const ns = 'characterProfile.spellBook';

    it('tells what was cast, the test and the place travelled to', async () => {
        expect(await cast({ name: 'Light' })).toEqual([
            expect.stringMatching(`^${ns}.castDone`),
        ]);
        expect(await cast({ name: 'Light', test: { success: true } })).toEqual([
            expect.stringMatching(`${ns}.castTestPassed$`),
        ]);
        expect(await cast({ name: 'Light', test: { success: false } })).toEqual(
            [expect.stringMatching(`${ns}.castTestFailed$`)]
        );
        expect(
            await cast({ name: 'Teleport', travel: { markerName: 'Tower' } })
        ).toEqual([expect.stringMatching(`^${ns}.castTravelDone`)]);
    });

    it('shows the reason of a refusal and does not throw', async () => {
        vi.mocked(castUtilitySpell).mockRejectedValue(new Error('No slots'));

        const { result, notices, keys } = setup(() => useUtilityCast('c', 'h'));

        await act(() => result.current.cast({} as never));

        expect(notices).toEqual(['No slots']);
        expect(keys()).toEqual([]);
    });
});

describe('useSlotToggle', () => {
    const sheet = {
        slots: [
            { level: 1, count: 4, current: 4 },
            { level: 2, count: 2, current: 1 },
        ],
        pact: { max: 2, current: 2 },
    } as unknown as CharacterSheet;

    const start = () => {
        const r = setup(() => useSlotToggle('c', 'h'));

        r.client.setQueryData(SHEET, sheet);
        r.client.setQueryData(SUMMARY, sheet);

        return {
            ...r,
            at: (key: readonly unknown[]) => {
                const s = r.client.getQueryData<CharacterSheet>(key);

                return [
                    ...(s?.slots?.map((x) => x.current) ?? []),
                    s?.pact?.current,
                ];
            },
        };
    };

    it('marks the slot at once on the sheet and its summary', async () => {
        let answer: () => void = () => undefined;

        vi.mocked(patchResources).mockReturnValue(
            new Promise((resolve) => {
                answer = () => resolve({} as never);
            })
        );

        const { result, at } = start();

        act(() => void result.current.setCurrent('1', 4, 3));

        await waitFor(() => expect(at(SHEET)).toEqual([3, 1, 2]));
        expect(at(SUMMARY)).toEqual([3, 1, 2]);
        expect(patchResources).toHaveBeenCalledWith('c', 'h', {
            slotsSpent: { 1: 1 },
        });

        await act(async () => answer());
    });

    it('the pact pool is a slot of its own', async () => {
        vi.mocked(patchResources).mockResolvedValue({} as never);

        const { result, at } = start();

        await act(() => result.current.setCurrent('pact', 2, 0));

        expect(at(SHEET)).toEqual([4, 1, 0]);
    });

    it('a failure puts both back and is told', async () => {
        vi.mocked(patchResources).mockRejectedValue(new Error('boom'));

        const { result, at, notices, keys } = start();

        await act(() => result.current.setCurrent('1', 4, 0));

        expect(at(SHEET)).toEqual([4, 1, 2]);
        expect(at(SUMMARY)).toEqual([4, 1, 2]);
        expect(notices).toEqual(['characterProfile.slots.failed']);
        expect(keys()).toEqual([]);
    });
});
