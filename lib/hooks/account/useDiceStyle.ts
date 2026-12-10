'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './keys';

import { diceStyleApi } from '@/lib/api/dice-style';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import type { DiceStyle } from '@/types/dice-style';

export function useDiceStyle() {
    const { data, isLoading } = useQuery({
        queryKey: accountKeys.diceStyle,
        queryFn: async () => (await diceStyleApi.get()).style,
        retry: false,
        staleTime: Infinity,
    });

    const saved = data ?? null;

    return { style: saved ?? CLASSIC_DICE_STYLE, saved, isLoading };
}

export function useSaveDiceStyle() {
    const qc = useQueryClient();

    const mutation = useMutation({
        mutationFn: (style: DiceStyle) => diceStyleApi.save(style),
        onSuccess: ({ style }) => qc.setQueryData(accountKeys.diceStyle, style),
    });

    return {
        save: async (style: DiceStyle) => {
            await mutation.mutateAsync(style);
        },
        isPending: mutation.isPending,
        error: mutation.error ? mutation.error.message : null,
    };
}

export function useResetDiceStyle() {
    const qc = useQueryClient();

    const mutation = useMutation({
        mutationFn: () => diceStyleApi.reset(),
        onSuccess: () => qc.setQueryData(accountKeys.diceStyle, null),
    });

    return {
        reset: async () => {
            await mutation.mutateAsync();
        },
        isPending: mutation.isPending,
        error: mutation.error ? mutation.error.message : null,
    };
}
