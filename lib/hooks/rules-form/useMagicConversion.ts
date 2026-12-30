'use client';

import { useEffect, useRef, useState } from 'react';

import { ApiError } from '@/lib/api/client';
import { previewMagicConversion } from '@/lib/api/rules';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { RulesetPatch } from '@/lib/utils/rules';
import type { CampaignRulesView } from '@/types/campaign/campaigns';
import type { MagicConversion } from '@/types/magic-conversion';
import type { LogLine } from '@/types/text';

export interface ConversionRequest {
    /** null: nothing is asked */
    data: MagicConversion | null;
    /** The heroes changed while the DM was looking */
    stale: boolean;
    /** The campaign's names of the old and the new reserve */
    names: ReserveNames;
    confirm: () => void;
    cancel: () => void;
}

export interface ReserveNames {
    before?: LogLine;
    after?: LogLine;
}

type Answer = { expected?: string } | null;

const isStaleConversion = (error: unknown): boolean =>
    error instanceof ApiError &&
    error.errorKey === API_ERRORS.MAGIC_CONVERSION_STALE;

export function useMagicConversion(
    campaignId: string,
    send: (patch: RulesetPatch) => Promise<CampaignRulesView>
) {
    const [shown, setShown] = useState<{
        data: MagicConversion;
        stale: boolean;
    } | null>(null);

    const [isSwitching, setSwitching] = useState(false);

    const [names, setNames] = useState<ReserveNames>({});

    const resolver = useRef<((answer: Answer) => void) | null>(null);

    const turn = useRef(0);

    const settle = (answer: Answer) => {
        resolver.current?.(answer);
        resolver.current = null;
        setShown(null);
    };

    useEffect(
        () => () => {
            turn.current += 1;
            resolver.current?.(null);
        },
        []
    );

    /** Resolves to null when the DM cancels or a later question replaces this one */
    const ask = async (
        patch: RulesetPatch,
        stale: boolean
    ): Promise<Answer> => {
        const own = ++turn.current;

        settle(null);

        const { conversion } = await previewMagicConversion(campaignId, patch);

        if (own !== turn.current) return null;

        // no heroes: nothing to confirm
        if (!conversion) return {};

        return new Promise<Answer>((resolve) => {
            resolver.current = resolve;
            setShown({ data: conversion, stale });
        });
    };

    /** Sends a patch that changes the payment; null when nothing was written */
    const write = async (
        { _base, ...patch }: RulesetPatch,
        named: ReserveNames = {}
    ): Promise<CampaignRulesView | null> => {
        setSwitching(true);
        setNames(named);

        try {
            for (let stale = false; ; stale = true) {
                const answer = await ask(patch, stale);

                if (!answer) return null;

                try {
                    return await send({
                        ...patch,
                        _base,
                        ...(answer.expected && { conversion: answer.expected }),
                    });
                } catch (error) {
                    if (!isStaleConversion(error)) throw error;
                }
            }
        } finally {
            setSwitching(false);
        }
    };

    const request: ConversionRequest = {
        data: shown?.data ?? null,
        stale: !!shown?.stale,
        names,
        confirm: () => settle({ expected: shown?.data.expected }),
        cancel: () => settle(null),
    };

    return { request, write, isSwitching };
}
