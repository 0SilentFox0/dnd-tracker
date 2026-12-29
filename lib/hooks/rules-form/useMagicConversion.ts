'use client';

import { useEffect, useRef, useState } from 'react';

import { previewMagicConversion } from '@/lib/api/rules';
import type { RulesetPatch } from '@/lib/utils/rules';
import type { MagicConversion } from '@/types/magic-conversion';

export interface ConversionRequest {
    /** null: nothing is asked */
    data: MagicConversion | null;
    /** The heroes changed while the DM was looking */
    stale: boolean;
    confirm: () => void;
    cancel: () => void;
}

type Answer = { expected?: string } | null;

export function useMagicConversion(campaignId: string) {
    const [shown, setShown] = useState<{
        data: MagicConversion;
        stale: boolean;
    } | null>(null);

    const resolver = useRef<((answer: Answer) => void) | null>(null);

    const settle = (answer: Answer) => {
        resolver.current?.(answer);
        resolver.current = null;
        setShown(null);
    };

    useEffect(() => () => resolver.current?.(null), []);

    /** Resolves to null when the DM cancels */
    const ask = async (
        patch: RulesetPatch,
        opts?: { stale: boolean }
    ): Promise<Answer> => {
        const { conversion } = await previewMagicConversion(campaignId, patch);

        // no heroes: nothing to confirm
        if (!conversion) return {};

        return new Promise<Answer>((resolve) => {
            resolver.current = resolve;
            setShown({ data: conversion, stale: !!opts?.stale });
        });
    };

    const request: ConversionRequest = {
        data: shown?.data ?? null,
        stale: !!shown?.stale,
        confirm: () => settle({ expected: shown?.data.expected }),
        cancel: () => settle(null),
    };

    return { request, ask };
}
