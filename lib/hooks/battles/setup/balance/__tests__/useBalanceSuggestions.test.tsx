// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import type { EncounterBudget } from '@/lib/utils/rules/systems/types';
import type { BattlePreparationParticipant } from '@/types/battle';

const sent = vi.hoisted(() => vi.fn());

const late = vi.hoisted(() => ({
    hold: false,
    answer: () => undefined as void,
}));

vi.mock('@/lib/hooks/battles/useBattleSetupQueries', () => ({
    useBattleBalance: () => ({
        isPending: false,
        mutate: (vars: unknown, opts: { onSuccess: (d: unknown) => void }) => {
            sent(vars);

            const answer = () =>
                opts.onSuccess({
                    suggestedEnemies: [
                        { unitId: 'wolf', quantity: 3 },
                        { unitId: 'bat', quantity: 1 },
                    ],
                });

            if (late.hold) late.answer = answer;
            else answer();
        },
    }),
}));

import { useBalanceSuggestions } from '../useBalanceSuggestions';

describe('useBalanceSuggestions', () => {
    it('прийняття пропозиції зберігає резерв ворогів (обмежений кількістю) і не чіпає союзників', () => {
        const participants: BattlePreparationParticipant[] = [
            {
                id: 'h1',
                type: ParticipantSourceType.CHARACTER,
                side: ParticipantSide.ALLY,
                quantity: 1,
            },
            {
                id: 'wolf',
                type: ParticipantSourceType.UNIT,
                side: ParticipantSide.ENEMY,
                quantity: 5,
                reserved: 4,
            },
            {
                id: 'old',
                type: ParticipantSourceType.UNIT,
                side: ParticipantSide.ENEMY,
                quantity: 2,
                reserved: 2,
            },
        ];

        const setParticipants = vi.fn();

        const { result } = renderHook(() =>
            useBalanceSuggestions({
                campaignId: 'c',
                participants,
                allies: {
                    value: { characterIds: ['h1'], units: [] },
                    exists: true,
                },
                setParticipants,
                budget: undefined,
            })
        );

        act(() => result.current.actions.suggest());
        act(() => result.current.actions.apply());

        expect(setParticipants).toHaveBeenCalledWith([
            participants[0],
            {
                id: 'wolf',
                type: 'unit',
                side: 'enemy',
                quantity: 3,
                reserved: 3,
            },
            { id: 'bat', type: 'unit', side: 'enemy', quantity: 1 },
        ]);
    });

    it('keeps starts of a kept enemy, trimmed to the new quantity and reserve', () => {
        const participants: BattlePreparationParticipant[] = [
            {
                id: 'wolf',
                type: ParticipantSourceType.UNIT,
                side: ParticipantSide.ENEMY,
                quantity: 5,
                reserved: 1,
                starts: [
                    { x: 0, y: 0 },
                    { x: 1, y: 0 },
                    { x: 2, y: 0 },
                    { x: 3, y: 0 },
                ],
            },
        ];

        const setParticipants = vi.fn();

        const { result } = renderHook(() =>
            useBalanceSuggestions({
                campaignId: 'c',
                participants,
                allies: {
                    value: { characterIds: ['h1'], units: [] },
                    exists: true,
                },
                setParticipants,
                budget: undefined,
            })
        );

        act(() => result.current.actions.suggest());
        act(() => result.current.actions.apply());

        const wolf = setParticipants.mock.calls[0][0][0];

        expect(wolf.starts).toEqual([
            { x: 0, y: 0 },
            { x: 1, y: 0 },
        ]);
    });

    it('drops an answer that is late for a changed roster', () => {
        late.hold = true;

        const hook = renderHook(
            (characterIds: string[]) =>
                useBalanceSuggestions({
                    campaignId: 'c',
                    participants: [],
                    allies: {
                        value: { characterIds, units: [] },
                        exists: true,
                    },
                    setParticipants: vi.fn(),
                    budget: undefined,
                }),
            { initialProps: ['h1'] }
        );

        act(() => hook.result.current.actions.suggest());
        hook.rerender(['h1', 'h2']);
        act(() => late.answer());

        expect(hook.result.current.suggested).toEqual([]);
        expect(hook.result.current.done).toBe(false);

        late.hold = false;
        act(() => hook.result.current.actions.suggest());

        expect(hook.result.current.suggested).toHaveLength(2);
        expect(hook.result.current.done).toBe(true);
    });

    it('offers the difficulties of the budget and sends the picked one', () => {
        const suggestionsOf = (budget: EncounterBudget | undefined) =>
            renderHook(() =>
                useBalanceSuggestions({
                    campaignId: 'c',
                    participants: [],
                    allies: {
                        value: { characterIds: ['h1'], units: [] },
                        exists: true,
                    },
                    setParticipants: vi.fn(),
                    budget,
                })
            ).result;

        const withBudget = suggestionsOf({
            difficulties: ['calm', 'grim'],
            defaultDifficulty: 'calm',
            thresholds: () => [1, 2],
            multiplier: () => 1,
        });

        expect(withBudget.current.xp).toEqual({
            difficulties: ['calm', 'grim'],
            difficulty: 'calm',
        });

        act(() => withBudget.current.actions.setDifficulty('grim'));
        act(() => withBudget.current.actions.suggest());

        expect(sent).toHaveBeenLastCalledWith(
            expect.objectContaining({ xpDifficulty: 'grim' })
        );

        const without = suggestionsOf(undefined);

        act(() => without.current.actions.suggest());

        expect(without.current.xp).toBeNull();
        expect(sent.mock.lastCall![0]).not.toHaveProperty('xpDifficulty');
    });
});
