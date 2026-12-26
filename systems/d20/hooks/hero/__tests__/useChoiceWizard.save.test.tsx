// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useChoiceWizard } from '../useChoiceWizard';

import { ApiError } from '@/lib/api/client';
import {
    featsById,
    refs,
    scores,
    sorcerer,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import { withAnOption } from '@/systems/d20/__tests__/rules/choices/stored-hero';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { ChoiceRefs } from '@/systems/d20/types/owners';

const api = vi.hoisted(() => ({ putCharacterChoices: vi.fn() }));

const ask = vi.hoisted(() => vi.fn());

vi.mock('@/systems/d20/api/choices', () => api);
vi.mock('@/lib/hooks/common/confirm/useConflictChoice', () => ({
    useConflictChoice: () => ask,
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const wrefs = {
    ...refs,
    ready: true,
    feats: Object.values(featsById),
    spells: [],
} as unknown as ChoiceRefs & { ready: boolean };

const initial: ChoicesState = {
    raceChoices: {},
    feats: [],
    classes: [{ classId: sorcerer.id, level: 3 }],
};

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider
        client={
            new QueryClient({ defaultOptions: { mutations: { retry: false } } })
        }
    >
        {children}
    </QueryClientProvider>
);

/** the hero as the server answers with: the stored state with the sent fields over it */
const answer = (raceChoices: Record<string, unknown> = {}) => ({
    id: 'h',
    feats: [],
    raceChoices,
    classes: [{ classId: sorcerer.id, level: 3 }],
});

const conflict = new ApiError('changed', 409, '/x', {
    error: 'changed',
    issues: [{ path: ['raceChoices'], current: 'other', message: 'changed' }],
});

const pickOwn = (result: { current: ReturnType<typeof useChoiceWizard> }) =>
    act(() => {
        const { data, set } = result.current.state;

        set(withAnOption(data, result.current.steps));
    });

const setup = () =>
    renderHook(
        () =>
            useChoiceWizard({
                campaignId: 'c',
                characterId: 'h',
                initial,
                hero: { level: 3, scores, skills: {}, classMode: true },
                refs: wrefs as never,
            }),
        { wrapper }
    );

describe('useChoiceWizard next with the real save pipeline', () => {
    beforeEach(() => {
        api.putCharacterChoices.mockReset().mockResolvedValue(answer());
        ask.mockReset();
    });

    afterEach(cleanup);

    it('sends only the changed picks over their base and only then advances', async () => {
        const { result } = setup();

        expect(result.current.steps.length).toBeGreaterThan(1);

        await pickOwn(result);
        await act(() => result.current.next());

        expect(api.putCharacterChoices).toHaveBeenCalledTimes(1);

        const body = api.putCharacterChoices.mock.calls[0][2];

        expect(Object.keys(body).sort()).toEqual(['_base', 'raceChoices']);
        expect(Object.keys(body._base)).toEqual(['raceChoices']);
        expect(result.current.index).toBe(1);
    });

    it('a step with nothing changed writes nothing', async () => {
        const { result } = setup();

        await act(() => result.current.next());

        expect(api.putCharacterChoices).not.toHaveBeenCalled();
        expect(result.current.index).toBe(1);
    });

    it('keeping theirs after a conflict shows the stored picks', async () => {
        api.putCharacterChoices
            .mockRejectedValueOnce(conflict)
            .mockResolvedValue(answer({ x: [{ id: 'theirs' }] }));
        ask.mockResolvedValue('theirs');

        const { result } = setup();

        await pickOwn(result);
        await act(() => result.current.next());

        expect(api.putCharacterChoices.mock.calls[1][2]).toEqual({ _base: {} });
        expect(result.current.state.data.raceChoices).toEqual({
            x: [{ id: 'theirs' }],
        });
    });

    it('a conflict left unanswered keeps the step and the pick', async () => {
        api.putCharacterChoices.mockRejectedValue(conflict);
        ask.mockResolvedValue('stay');

        const { result } = setup();

        await pickOwn(result);

        const picked = result.current.state.data;

        await act(() => result.current.next());

        expect(result.current.index).toBe(0);
        expect(result.current.state.data).toEqual(picked);
    });

    it('a failed PUT keeps the step and surfaces the error', async () => {
        api.putCharacterChoices.mockRejectedValue(
            new ApiError('boom', 400, '/x', { error: 'boom' })
        );

        const { result } = setup();

        await pickOwn(result);
        await act(() => result.current.next());

        expect(api.putCharacterChoices).toHaveBeenCalledTimes(1);
        expect(result.current.index).toBe(0);
        expect(result.current.error).toBe('boom');
    });

    it('a pick changed while its step is saved stays', async () => {
        let done = (_: unknown) => {};

        api.putCharacterChoices.mockImplementationOnce(
            () => new Promise((resolve) => (done = resolve))
        );

        const { result } = setup();

        await pickOwn(result);

        const sent = result.current.state.data.raceChoices;

        let next = Promise.resolve();

        act(() => {
            next = result.current.next();
        });
        await act(async () => {
            const { data, set } = result.current.state;

            set({ ...data, raceChoices: {} });
        });
        await act(async () => {
            done(answer(sent));
            await next;
        });

        expect(result.current.state.data.raceChoices).toEqual({});
    });
});
